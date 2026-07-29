"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Spinner, Modal } from "react-bootstrap";
import { Icon } from "@iconify/react";
import toast from "react-hot-toast";
import axiosInstance from "@/axiosInstance/axiosInstance";
import { useApp } from "@/context/AppContext";
import "./model/instagramImportFilter.css";

function getApiBase() {
  const b = (process.env.NEXT_PUBLIC_BASE_API_URL || "").trim();
  return b.replace(/\/$/, "");
}

/** Server fetches the CDN (same as upload) — browser <img> cannot use IG URLs directly. */
function getPreviewProxySrc(sourceUrl) {
  const base = getApiBase();
  if (!base || !sourceUrl) return sourceUrl;
  return `${base}/admin/instagram/preview?url=${encodeURIComponent(sourceUrl)}`;
}

/** Clamp fixed flyout so it stays on-screen (approx flyout size for layout). */
function clampImageHoverPosition(clientX, clientY) {
  const pad = 18;
  const boxW = 300;
  const boxH = 300;
  if (typeof window === "undefined") return { x: clientX + pad, y: clientY + pad };
  let x = clientX + pad;
  let y = clientY + pad;
  x = Math.min(Math.max(8, x), window.innerWidth - boxW - 8);
  y = Math.min(Math.max(8, y), window.innerHeight - boxH - 8);
  return { x, y };
}

function isLikelyVideoUrl(u) {
  return /\.(mp4|m3u8|webm)(\?|$|#)/i.test(String(u || "")) || /\/(video|reel)\//i.test(String(u || ""));
}

function getImagePayloadValue(fullUrl) {
  if (!fullUrl) return "";
  if (!fullUrl.startsWith("http://") && !fullUrl.startsWith("https://")) {
    return fullUrl.startsWith("/") ? fullUrl.slice(1) : fullUrl;
  }
  const imageBaseUrl = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "").trim();
  if (imageBaseUrl) {
    const baseUrls = [`${imageBaseUrl}/`, imageBaseUrl];
    for (const base of baseUrls) {
      if (fullUrl.startsWith(base)) {
        return fullUrl.replace(base, "");
      }
    }
  }
  return fullUrl;
}

/** Prefer server `storageKey` so DB stores `ai-faceswap/...` even if NEXT_PUBLIC_IMAGE_BASE_URL ≠ R2_PUBLIC_URL. */
function bulkMediaPath(item) {
  const key = item && String(item.storageKey || "").trim();
  if (key) return key.startsWith("/") ? key.slice(1) : key;
  const url = item && String(item.bucketUrl || "").trim();
  return getImagePayloadValue(url) || url;
}

function parseUrlsFromText(text) {
  if (!text || !String(text).trim()) return [];
  const trimmed = String(text).trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim()))
          .filter((s) => s.length > 0);
      }
    } catch {
      /* fall through */
    }
    const inner = trimmed.replace(/^\[/, "").replace(/\]$/, "").trim();
    if (inner) {
      return inner
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter((s) => s.length > 0);
    }
    return [];
  }
  /* One URL per line and/or comma-separated: link, link, link */
  return trimmed
    .split(/[\n\r]+|,\s*/)
    .map((s) => s.trim().replace(/^["']|["']$/g, ""))
    .filter((s) => s.length > 0);
}

function toastBulkResult(apiResponse) {
  const d = apiResponse?.data?.data ?? {};
  const created = Number(d.created) || 0;
  const updated = Number(d.updated) || 0;
  const skipped = Number(d.skipped) || 0;
  if (created > 0 || updated > 0) {
    const parts = [];
    if (created) parts.push(`added ${created}`);
    if (updated) parts.push(`updated ${updated}`);
    if (skipped) parts.push(`${skipped} skipped`);
    toast.success(parts.join(" · "));
  } else if (skipped > 0) {
    toast.success(`No new filters (${skipped} skipped).`);
  } else {
    toast.success("Done.");
  }
}

async function publicPostJson(path, body) {
  const base = getApiBase();
  if (!base) {
    throw new Error("NEXT_PUBLIC_BASE_API_URL is not set");
  }
  const url = `${base}/${String(path).replace(/^\//, "")}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.message || res.statusText || "Request failed";
    throw new Error(msg);
  }
  return json;
}

const InstagramImportLayer = ({ category_id }) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { selectedApp } = useApp();
  const packageName = selectedApp?.packageName;

  const category_name = searchParams.get("name") || "";
  const pageCategoryType =
    searchParams.get("ctype") === "video" || searchParams.get("ctype") === "image"
      ? searchParams.get("ctype")
      : null;
  const returnTo = searchParams.get("returnTo");

  const backHref =
    returnTo && returnTo.startsWith("/")
      ? returnTo
      : (() => {
          const q = new URLSearchParams();
          if (category_name) q.set("name", category_name);
          if (pageCategoryType) q.set("ctype", pageCategoryType);
          const qs = q.toString();
          return `/category-list/${category_id}${qs ? `?${qs}` : ""}`;
        })();

  const [rawInput, setRawInput] = useState("");
  const [step, setStep] = useState(1);
  /** { url, thumbnail?, isVideo } */
  const [mediaItems, setMediaItems] = useState([]);
  const [fetching, setFetching] = useState(false);
  const [importing, setImporting] = useState(false);
  /** Index → preview failed (Instagram CDN often blocks hotlinking from non-IG referrers). */
  const [previewBroken, setPreviewBroken] = useState(() => new Set());
  const [videoModal, setVideoModal] = useState({ open: false, src: "", poster: "" });
  const [imageModal, setImageModal] = useState({ open: false, src: "" });
  /** Floating hover preview (not modal) — fixed to viewport via portal. */
  const [imageHoverPreview, setImageHoverPreview] = useState(null);
  const modalVideoRef = useRef(null);

  const isVideoCategory = pageCategoryType === "video";
  const canRun = category_id && category_id !== "all" && packageName;

  useEffect(() => {
    if (!videoModal.open && modalVideoRef.current) {
      modalVideoRef.current.pause();
      modalVideoRef.current.currentTime = 0;
    }
  }, [videoModal.open]);

  useEffect(() => {
    if (imageModal.open) setImageHoverPreview(null);
  }, [imageModal.open]);

  useEffect(() => {
    if (step !== 2) setImageHoverPreview(null);
  }, [step]);

  const handleFetch = async () => {
    const list = parseUrlsFromText(rawInput);
    if (list.length === 0) {
      toast.error("Paste at least one Instagram post or reel URL (JSON array, comma-separated, or one per line).");
      return;
    }
    if (!getApiBase()) {
      toast.error("Configure NEXT_PUBLIC_BASE_API_URL in the admin .env file.");
      return;
    }
    setFetching(true);
    try {
      const body = { urls: list, packageName: packageName || undefined, type: isVideoCategory ? "video" : "image" };
      const json = await publicPostJson("admin/instagram/source-only", body);
      const urls = json?.data?.urls;
      if (!Array.isArray(urls) || urls.length === 0) {
        toast.error("No direct media URLs returned. Links may be private or unsupported.");
        return;
      }
      const apiItems = json?.data?.items;
      let nextItems;
      if (isVideoCategory && Array.isArray(apiItems) && apiItems.length > 0) {
        nextItems = apiItems.map((it) => ({
          url: it.url,
          thumbnail: it.thumbnail || null,
          isVideo: true,
        }));
      } else {
        nextItems = urls.map((u) => ({
          url: u,
          thumbnail: null,
          isVideo: isLikelyVideoUrl(u),
        }));
      }
      setMediaItems(nextItems);
      setPreviewBroken(new Set());
      setStep(2);
      toast.success(`Found ${nextItems.length} media file(s). Remove any you do not need, then import.`);
    } catch (e) {
      toast.error(e?.message || "Failed to resolve Instagram links.");
    } finally {
      setFetching(false);
    }
  };

  const removeAt = (index) => {
    const removed = mediaItems[index];
    const removedPreviewSrc = removed && removed.url ? getPreviewProxySrc(removed.url) : null;

    setMediaItems((prev) => prev.filter((_, i) => i !== index));
    setPreviewBroken((prev) => {
      const next = new Set();
      for (const i of prev) {
        if (i < index) next.add(i);
        else if (i > index) next.add(i - 1);
      }
      return next;
    });
    if (removedPreviewSrc) {
      setImageHoverPreview((prev) => (prev?.src === removedPreviewSrc ? null : prev));
    }
  };

  const handleImport = async () => {
    if (mediaItems.length === 0) {
      toast.error("Add at least one media URL, or go back to fetch again.");
      return;
    }
    if (!packageName) {
      toast.error("Select an app in the header (app switcher) first.");
      return;
    }
    setImporting(true);
    try {
      if (isVideoCategory) {
        const videos = mediaItems.filter((m) => m.isVideo);
        if (videos.length === 0) {
          toast.error("No video files in the selection. This category only accepts video filters.");
          setImporting(false);
          return;
        }
        const sourceUrls = [];
        for (const m of videos) {
          sourceUrls.push(m.url);
          if (m.thumbnail) {
            sourceUrls.push(m.thumbnail);
          }
        }
        const up = await publicPostJson("admin/instagram/upload-from-sources", {
          sourceUrls,
          categoryId: category_id,
          categoryName: category_name || undefined,
        });
        const items = up?.data?.items;
        if (!Array.isArray(items) || items.length === 0) {
          throw new Error("No files were uploaded to storage.");
        }
        const bySource = new Map((items || []).map((it) => [it.sourceUrl, it]));
        const rows = videos
          .map((m, i) => {
            const vItem = bySource.get(m.url);
            if (!vItem || String(vItem.type || "").toLowerCase() !== "video" || !String(vItem.bucketUrl || "").trim()) {
              return null;
            }
            let videoThumbnail = null;
            if (m.thumbnail) {
              const tItem = bySource.get(m.thumbnail);
              if (tItem && (String(tItem.storageKey || "").trim() || String(tItem.bucketUrl || "").trim())) {
                videoThumbnail = bulkMediaPath(tItem);
              }
            }
            return {
              categoryId: category_id,
              packageName,
              name: `Instagram ${i + 1}`,
              videolink: bulkMediaPath(vItem),
              videoThumbnail,
            };
          })
          .filter(Boolean);
        if (rows.length === 0) {
          toast.error("No video files could be uploaded. Check your selection.");
          setImporting(false);
          return;
        }
        const bulkRes = await axiosInstance.post("admin/filter/bulkUpload", rows, { timeout: 120000 });
        toastBulkResult(bulkRes);
      } else {
        const sourceUrls = mediaItems.map((m) => m.url);
        const up = await publicPostJson("admin/instagram/upload-from-sources", {
          sourceUrls,
          categoryId: category_id,
          categoryName: category_name || undefined,
        });
        const items = up?.data?.items;
        if (!Array.isArray(items) || items.length === 0) {
          throw new Error("No files were uploaded to storage.");
        }

        const rows = items
          .filter(
            (it) =>
              (it.type || "").toLowerCase() !== "video" &&
              (String(it.storageKey || "").trim() || String(it.bucketUrl || "").trim())
          )
          .map((it, i) => ({
            categoryId: category_id,
            packageName,
            name: `Instagram ${i + 1}`,
            image: bulkMediaPath(it),
          }));
        if (rows.length === 0) {
          toast.error(
            "No image files in the selection. This category only accepts image filters, or your reel returned only video—try a video category."
          );
          setImporting(false);
          return;
        }
        if (rows.length < items.length) {
          toast("Some video-only items were skipped (image category).", { icon: "ℹ️" });
        }
        const bulkRes = await axiosInstance.post("admin/filter/bulkUpload", rows, { timeout: 120000 });
        toastBulkResult(bulkRes);
      }

      router.push(backHref);
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.message || e?.message || "Import failed.");
    } finally {
      setImporting(false);
    }
  };

  const titleHint = isVideoCategory
    ? "Reels and video posts are stored on your bucket, then added as video filters (poster optional)."
    : "Posts with photos are moved to your bucket, then added as image filters. Pure reels (video only) work best in a video category.";

  return (
    <div className="ig-import-page">
      <div
        className="ig-import-page-hero text-white mb-3"
        style={{
          borderRadius: "16px",
          background: "linear-gradient(135deg, #833ab4 0%, #fd1d1d 50%, #fcb045 100%)",
          padding: "1rem 1.25rem",
          boxShadow: "0 10px 32px rgba(131, 58, 180, 0.22)",
        }}
      >
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 flex-grow-1 min-w-0">
            <Link
              href={backHref}
              className="ig-back-btn d-inline-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: "rgba(255,255,255,0.2)",
                color: "#fff",
                textDecoration: "none",
                backdropFilter: "blur(8px)",
              }}
              title="Back to filters"
            >
              <Icon icon="mdi:arrow-left" style={{ fontSize: 22 }} />
            </Link>
            <div className="ig-illus ig-illus--compact d-flex align-items-center justify-content-center flex-shrink-0">
              <Icon icon="mdi:instagram" className="text-white" style={{ fontSize: 22 }} />
            </div>
            <div className="min-w-0">
              <div className="ig-import-step" style={{ color: "rgba(255,255,255,0.9)", marginBottom: "0.2rem" }}>
                {step === 1 ? "Step 1 of 2" : "Step 2 of 2"}
              </div>
              <h1 className="h5 mb-0 fw-bold text-white text-truncate">Import from Instagram</h1>
              <p className="mb-0 small text-truncate" style={{ opacity: 0.92, fontSize: "0.78rem" }}>
                {category_name ? (
                  <>
                    <strong>{category_name}</strong>
                    {pageCategoryType ? ` · ${pageCategoryType}` : ""} · {packageName || "Select an app"}
                  </>
                ) : null}
              </p>
            </div>
          </div>
        </div>
        <p className="ig-hint small mt-2 mb-0" style={{ color: "rgba(255,255,255,0.85)", fontSize: "0.72rem", lineHeight: 1.45 }}>
          {titleHint}
        </p>
      </div>

      <div
        className="card border-0 shadow-sm"
        style={{ borderRadius: 16, overflow: "hidden" }}
      >
        <div className="card-body p-3 p-lg-4">
          {step === 1 && (
            <>
              <p className="ig-hint text-secondary mb-2" style={{ fontSize: "0.8125rem" }}>
                Paste a <strong>JSON array</strong> of links, <strong>one link per line</strong>, or{" "}
                <strong>comma-separated</strong> URLs on one line (e.g. <code className="small">url1, url2, url3</code>).
              </p>
              <textarea
                className="form-control ig-import-textarea w-100"
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                disabled={!canRun || fetching}
                rows={12}
                placeholder={`[\n  "https://www.instagram.com/p/…",\n  "https://www.instagram.com/reel/…"\n]\n\n— or —\n\nhttps://www.instagram.com/reel/a, https://www.instagram.com/reel/b`}
              />
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3">
                <span className="ig-hint small m-0">Fetch direct media URLs (nothing stored until you import).</span>
                <div className="d-flex gap-2">
                  <Link href={backHref} className="btn ig-cta-secondary" prefetch={false}>
                    Cancel
                  </Link>
                  <button
                    type="button"
                    className="btn ig-cta-primary d-inline-flex align-items-center gap-2"
                    onClick={handleFetch}
                    disabled={!canRun || fetching}
                  >
                    {fetching ? (
                      <>
                        <Spinner size="sm" animation="border" className="text-white" />
                        Resolving…
                      </>
                    ) : (
                      <>
                        <Icon icon="mdi:download-outline" className="text-lg" />
                        Fetch media
                      </>
                    )}
                  </button>
                </div>
              </div>
              {!packageName && (
                <p className="text-warning small mt-3 mb-0 d-flex align-items-center gap-1">
                  <Icon icon="mdi:alert" /> Use the app switcher in the header to choose a package.
                </p>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <p className="ig-hint text-secondary mb-2">
                Preview and remove any file you do not need. Then upload to your bucket and create filters in this
                category.
              </p>
              <p className="small text-muted mb-3 p-2 rounded-2" style={{ background: "rgba(13, 110, 253, 0.08)", border: "1px solid rgba(13, 110, 253, 0.15)" }}>
                <Icon icon="mdi:information-outline" className="me-1 text-primary" style={{ verticalAlign: "-0.1em" }} />
                Previews load through your API (<code className="small">GET /admin/instagram/preview</code>) so the server
                fetches the same CDN URLs the upload uses. Very large videos may show a still or empty tile until you import.
              </p>
              <div className="ig-preview-grid mb-4" role="list" style={{ maxHeight: 400 }}>
                {mediaItems.map((item, idx) => {
                  const u = item.url;
                  const isVid = item.isVideo;
                  const broken = previewBroken.has(idx);
                  const previewSrc = getPreviewProxySrc(u);
                  const thumbSrc = item.thumbnail ? getPreviewProxySrc(item.thumbnail) : null;
                  const openVideoModal = () => {
                    setVideoModal({ open: true, src: previewSrc, poster: thumbSrc || "" });
                  };
                  const openImageModal = () => {
                    setImageHoverPreview(null);
                    setImageModal({ open: true, src: previewSrc });
                  };
                  return (
                    <div
                      key={`${idx}-${String(u).slice(0, 32)}`}
                      className={`ig-preview-card ${isVid ? "ig-preview-card--video" : ""}`}
                      role="listitem"
                      onMouseEnter={(e) => {
                        if (isVid) {
                          const v = e.currentTarget.querySelector("video[data-ig-hover]");
                          if (v) v.play().catch(() => {});
                          return;
                        }
                        if (!broken) {
                          const { x, y } = clampImageHoverPosition(e.clientX, e.clientY);
                          setImageHoverPreview({ src: previewSrc, x, y });
                        }
                      }}
                      onMouseMove={(e) => {
                        if (isVid || broken) return;
                        setImageHoverPreview((prev) => {
                          if (!prev || prev.src !== previewSrc) return prev;
                          const { x, y } = clampImageHoverPosition(e.clientX, e.clientY);
                          return { src: previewSrc, x, y };
                        });
                      }}
                      onMouseLeave={(e) => {
                        if (isVid) {
                          const v = e.currentTarget.querySelector("video[data-ig-hover]");
                          if (v) {
                            v.pause();
                            v.currentTime = 0;
                          }
                          return;
                        }
                        setImageHoverPreview((prev) => (prev?.src === previewSrc ? null : prev));
                      }}
                      onClick={(e) => {
                        if (e.target.closest(".ig-preview-remove")) return;
                        if (broken) return;
                        if (isVid) openVideoModal();
                        else openImageModal();
                      }}
                      style={!broken ? { cursor: "pointer" } : undefined}
                      title={
                        broken
                          ? undefined
                          : isVid
                            ? "Hover to play · click for full preview"
                            : "Hover for preview · click for full size"
                      }
                    >
                      {isVid ? (
                        broken ? (
                          <div
                            className="d-flex flex-column align-items-center justify-content-center w-100 h-100 p-2"
                            style={{ minHeight: 100, background: "linear-gradient(145deg, #1e293b, #0f172a)" }}
                          >
                            <Icon icon="mdi:play-circle-outline" className="text-white-50 mb-1" style={{ fontSize: 28 }} />
                            <span className="text-white-50" style={{ fontSize: 10 }}>
                              Preview failed
                            </span>
                          </div>
                        ) : (
                          <div className="ig-preview-video-inner">
                            {thumbSrc ? (
                              <img
                                className="ig-preview-video-poster"
                                src={thumbSrc}
                                alt=""
                                loading="lazy"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <div
                                className="ig-preview-video-poster ig-preview-video-poster--placeholder"
                                aria-hidden
                              />
                            )}
                            <video
                              data-ig-hover
                              className="ig-preview-video-el"
                              src={previewSrc}
                              muted
                              loop
                              playsInline
                              preload="metadata"
                              onError={() =>
                                setPreviewBroken((prev) => new Set([...prev, idx]))
                              }
                            />
                            <span className="ig-preview-play-hint" aria-hidden>
                              <Icon icon="mdi:play-circle" />
                            </span>
                          </div>
                        )
                      ) : broken ? (
                        <div
                          className="d-flex flex-column align-items-center justify-content-center w-100 h-100 p-2 text-center"
                          style={{ minHeight: 100, background: "linear-gradient(145deg, #1e293b, #0f172a)" }}
                        >
                          <Icon icon="mdi:image-off-outline" className="text-white-50 mb-1" style={{ fontSize: 28 }} />
                          <span className="text-white-50" style={{ fontSize: 9, lineHeight: 1.2 }}>
                            Could not load preview
                          </span>
                        </div>
                      ) : (
                        <img
                          src={previewSrc}
                          alt=""
                          loading="lazy"
                          onError={() =>
                            setPreviewBroken((prev) => new Set([...prev, idx]))
                          }
                        />
                      )}
                      <span className="ig-preview-badge">{isVid ? "Video" : "Image"}</span>
                      <button
                        type="button"
                        className="ig-preview-remove"
                        title="Remove"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeAt(idx);
                        }}
                        disabled={importing}
                        aria-label="Remove"
                      >
                        <Icon icon="mdi:close" className="text-lg" />
                      </button>
                    </div>
                  );
                })}
              </div>
              {mediaItems.length === 0 && (
                <p className="text-warning small">All items removed. Go back to step 1.</p>
              )}
              <div className="d-flex flex-wrap justify-content-between gap-3">
                <button
                  type="button"
                  className="btn ig-cta-secondary d-inline-flex align-items-center"
                  onClick={() => setStep(1)}
                  disabled={importing}
                >
                  <Icon icon="mdi:arrow-left" className="me-1" />
                  Back
                </button>
                <div className="d-flex gap-2">
                  <Link href={backHref} className="btn ig-cta-secondary" prefetch={false} onClick={(e) => importing && e.preventDefault()}>
                    Close
                  </Link>
                  <button
                    type="button"
                    className="btn ig-cta-primary d-inline-flex align-items-center gap-2"
                    onClick={handleImport}
                    disabled={!canRun || importing || mediaItems.length === 0}
                  >
                    {importing ? (
                      <>
                        <Spinner size="sm" animation="border" className="text-white" />
                        Uploading & creating…
                      </>
                    ) : (
                      <>
                        <Icon icon="mdi:cloud-upload-outline" className="text-lg" />
                        Upload & add filters
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {typeof document !== "undefined" &&
        imageHoverPreview &&
        createPortal(
          <div
            className="ig-hover-image-flyout"
            style={{
              position: "fixed",
              left: imageHoverPreview.x,
              top: imageHoverPreview.y,
              zIndex: 1080,
              pointerEvents: "none",
            }}
            role="presentation"
          >
            <img src={imageHoverPreview.src} alt="" />
          </div>,
          document.body
        )}

      <Modal
        show={imageModal.open}
        onHide={() => setImageModal({ open: false, src: "" })}
        centered
        size="xl"
        dialogClassName="ig-image-modal"
      >
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="h6">Image preview</Modal.Title>
        </Modal.Header>
        <Modal.Body className="pt-2 pb-4 text-center">
          {imageModal.src ? (
            <img
              key={imageModal.src}
              src={imageModal.src}
              alt=""
              className="rounded-3"
              style={{
                maxWidth: "100%",
                maxHeight: "min(85vh, 1200px)",
                width: "auto",
                height: "auto",
                objectFit: "contain",
                background: "#0f172a",
              }}
            />
          ) : null}
        </Modal.Body>
      </Modal>

      <Modal
        show={videoModal.open}
        onHide={() => setVideoModal({ open: false, src: "", poster: "" })}
        centered
        size="lg"
        dialogClassName="ig-video-modal"
      >
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="h6">Video preview</Modal.Title>
        </Modal.Header>
        <Modal.Body className="pt-2 pb-4">
          {videoModal.src ? (
            <video
              ref={modalVideoRef}
              key={videoModal.src}
              className="w-100 rounded-3"
              style={{ maxHeight: "70vh", background: "#000" }}
              src={videoModal.src}
              poster={videoModal.poster || undefined}
              controls
              playsInline
              autoPlay
            />
          ) : null}
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default InstagramImportLayer;
