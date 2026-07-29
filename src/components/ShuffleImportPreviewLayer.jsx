"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@iconify/react";
import toast from "react-hot-toast";
import { Modal } from "react-bootstrap";
import { useImageUrl } from "@/lib/imageUtils";

const STORAGE_KEY = "shuffleImportPreview";
const APPLY_KEY = "shuffleImportPreviewApply";

function uniqueUrls(urls) {
  const seen = new Set();
  const out = [];
  for (const u of urls) {
    const k = String(u || "").trim();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  return out;
}

export default function ShuffleImportPreviewLayer() {
  const router = useRouter();
  const getImageUrl = useImageUrl();
  const [ready, setReady] = useState(false);
  const [payload, setPayload] = useState(null);
  const [urls, setUrls] = useState([]);
  /** URLs removed from the active grid — kept until you purge here or leave them in bin on main page after Apply */
  const [removedBin, setRemovedBin] = useState([]);
  const [previewUrl, setPreviewUrl] = useState(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        setPayload(null);
        setUrls([]);
        return;
      }
      const data = JSON.parse(raw);
      const list = Array.isArray(data.urls) ? data.urls.filter(Boolean) : [];
      setPayload(data);
      setUrls(list);
    } catch {
      setPayload(null);
      setUrls([]);
    } finally {
      setReady(true);
    }
  }, []);

  const title = payload?.title || "Image preview";
  const subtitle = useMemo(() => {
    if (!payload) return "";
    if (payload.mode === "input") return "Unique URLs from your input";
    if (payload.mode === "deletedBin")
      return "Removed URLs bin — same gallery as input preview; Apply & return saves the grid back to the bin";
    const pkg = payload.packageName ? ` · ${payload.packageName}` : "";
    return `Section preview${pkg}`;
  }, [payload]);

  const removeAt = useCallback((index) => {
    setUrls((prev) => {
      const removed = prev[index];
      if (removed != null) {
        setRemovedBin((bin) => uniqueUrls([...bin, removed]));
      }
      return prev.filter((_, i) => i !== index);
    });
  }, []);

  const purgeFromRemovedBin = useCallback((index) => {
    setRemovedBin((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const copyAllRemoved = useCallback(() => {
    if (!removedBin.length) return;
    const text = removedBin.join("\n");
    navigator.clipboard.writeText(text).then(
      () => toast.success(`Copied ${removedBin.length} URL(s)`),
      () => toast.error("Could not copy")
    );
  }, [removedBin]);

  const copyOneRemoved = useCallback((u) => {
    const text = String(u ?? "").trim();
    if (!text) return;
    navigator.clipboard.writeText(text).then(
      () => toast.success("URL copied"),
      () => toast.error("Could not copy")
    );
  }, []);

  const applyAndBack = () => {
    if (!payload) {
      router.push("/shuffle-import");
      return;
    }
    try {
      sessionStorage.setItem(
        APPLY_KEY,
        JSON.stringify({
          mode: payload.mode,
          sectionId: payload.sectionId,
          urls,
          deletedUrls: removedBin,
        })
      );
    } catch {
      toast.error("Could not save changes");
      return;
    }
    sessionStorage.removeItem(STORAGE_KEY);
    router.push("/shuffle-import");
  };

  if (!ready) {
    return (
      <div className="text-center py-5 sip-sections-enter">
        <div className="spinner-border text-primary" role="status" />
        <p className="small text-muted mt-3 mb-0">Loading preview…</p>
      </div>
    );
  }

  if (payload === null && urls.length === 0) {
    return (
      <div className="sip-empty si-sections-enter text-center py-5 px-3">
        <div
          className="rounded-4 d-inline-flex align-items-center justify-content-center mb-3 text-white"
          style={{
            width: 72,
            height: 72,
            background: "linear-gradient(135deg, #487FFF, #23D58F)",
          }}
        >
          <Icon icon="mdi:image-off-outline" style={{ fontSize: 36 }} />
        </div>
        <p className="fw-semibold text-dark mb-2" style={{ fontSize: "1rem" }}>Nothing to preview</p>
        <p className="text-muted small mb-4" style={{ maxWidth: 320, margin: "0 auto" }}>
          Open this page from <strong>Shuffle import</strong> using the preview buttons next to your URLs.
        </p>
        <button type="button" className="btn btn-primary rounded-pill px-4" onClick={() => router.push("/shuffle-import")}>
          <Icon icon="mdi:arrow-left" className="me-2" />
          Back to shuffle import
        </button>
      </div>
    );
  }

  return (
    <>
      <style>{`
        .sip-wrap { max-width: 1200px; margin: 0 auto; padding: 0 0.25rem; }
        @media (min-width: 576px) { .sip-wrap { padding: 0; } }

        .sip-hero {
          border-radius: 14px;
          padding: 1rem 1.125rem;
          background: linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(255, 255, 255, 0.95) 45%, rgba(35, 213, 143, 0.08) 100%);
          border: 1px solid rgba(72, 127, 255, 0.18);
          box-shadow: 0 1px 0 rgba(255,255,255,0.8) inset;
        }
        @media (min-width: 768px) {
          .sip-hero { padding: 1.125rem 1.25rem; }
        }

        .sip-back {
          font-size: 0.8125rem;
          font-weight: 600;
          color: #334155;
          padding: 0.25rem 0;
          margin-bottom: 0.75rem;
          border: none;
          background: none;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          transition: color 0.15s ease;
        }
        .sip-back:hover { color: #487FFF; }

        .sip-hero-main {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        @media (min-width: 768px) {
          .sip-hero-main {
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
            gap: 1.25rem;
          }
        }

        .sip-hero-text {
          min-width: 0;
          flex: 1;
        }

        .sip-title-row {
          display: flex;
          align-items: flex-start;
          gap: 0.65rem;
        }

        .sip-icon-box {
          flex-shrink: 0;
          width: 36px;
          height: 36px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #487FFF, #3d9cf0);
          color: #fff;
          box-shadow: 0 2px 8px rgba(72, 127, 255, 0.35);
        }
        .sip-icon-box svg, .sip-icon-box .iconify { font-size: 1.125rem !important; width: 1.125rem !important; height: 1.125rem !important; }

        .sip-title {
          font-size: 1rem;
          font-weight: 600;
          line-height: 1.35;
          color: #0f172a;
          letter-spacing: -0.01em;
          margin: 0 0 0.2rem 0;
        }
        .sip-sub {
          font-size: 0.8125rem;
          line-height: 1.4;
          color: #64748b;
          margin: 0;
        }

        .sip-hero-actions {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: 0.75rem;
          flex-shrink: 0;
        }
        @media (min-width: 576px) {
          .sip-hero-actions {
            flex-direction: row;
            flex-wrap: wrap;
            align-items: center;
            justify-content: flex-end;
          }
        }
        @media (min-width: 768px) {
          .sip-hero-actions {
            border-left: 1px solid rgba(72, 127, 255, 0.15);
            padding-left: 1.25rem;
            margin-left: 0;
          }
        }
        @media (max-width: 767.98px) {
          .sip-hero-actions {
            padding-top: 0.75rem;
            border-top: 1px solid rgba(15, 23, 42, 0.06);
          }
        }

        .sip-count-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 0.8125rem;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          padding: 0.45rem 0.85rem;
          border-radius: 999px;
          background: rgba(72, 127, 255, 0.12);
          color: #1d4ed8;
          border: 1px solid rgba(72, 127, 255, 0.28);
          white-space: nowrap;
        }

        .sip-action-btns {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        @media (min-width: 400px) {
          .sip-action-btns {
            flex-direction: row;
            flex-wrap: wrap;
            justify-content: flex-end;
          }
        }

        .sip-action-btns .btn {
          font-size: 0.8125rem;
          font-weight: 600;
          padding: 0.5rem 1rem;
          border-radius: 10px;
          min-height: 40px;
        }
        .sip-action-btns .btn-primary {
          box-shadow: 0 2px 8px rgba(72, 127, 255, 0.35);
        }

        .sip-grid-wrap {
          margin-top: 1.25rem;
        }

        /* Match FiltersListLayer: row gy-4 → col-6 col-sm-4 col-lg-2 */
        .sip-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1.5rem;
        }
        @media (min-width: 576px) {
          .sip-grid {
            grid-template-columns: repeat(3, 1fr);
          }
        }
        @media (min-width: 992px) {
          .sip-grid {
            grid-template-columns: repeat(6, 1fr);
          }
        }

        .sip-tile {
          display: flex;
          flex-direction: column;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .sip-tile:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 28px rgba(15, 23, 42, 0.12);
        }

        /* Same frame as filter cards: 2 / 3 + cover */
        .sip-tile-media {
          flex-shrink: 0;
          overflow: hidden;
          background: #e2e8f0;
        }
        .sip-tile-media img {
          display: block;
        }
        .sip-tile-actions {
          flex-shrink: 0;
          padding: 0.45rem 0.5rem;
          display: flex;
          justify-content: center;
          align-items: center;
          background: rgba(255, 255, 255, 0.98);
          border-top: 1px solid rgba(15, 23, 42, 0.08);
        }
        .sip-del-btn {
          width: 100%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.25rem;
          font-size: 0.75rem;
          font-weight: 600;
          padding: 0.35rem 0.5rem;
          line-height: 1.2;
          border-radius: 8px;
          border: none;
        }
        .sip-sections-enter {
          animation: sipFadeUp 0.45s ease forwards;
        }
        @keyframes sipFadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .sip-removed-card {
          margin-top: 1.75rem;
          padding: 1rem 1.125rem;
          border-radius: 14px;
          border: 1px dashed rgba(241, 65, 108, 0.45);
          background: linear-gradient(180deg, rgba(241, 65, 108, 0.06) 0%, rgba(255, 255, 255, 0.92) 100%);
        }
        .sip-removed-head {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        @media (min-width: 576px) {
          .sip-removed-head {
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
          }
        }
        .sip-removed-list {
          margin-top: 1rem;
          border: 1px solid rgba(15, 23, 42, 0.1);
          border-radius: 10px;
          overflow: hidden;
          background: #fff;
          max-height: 320px;
          overflow-y: auto;
        }
        .sip-removed-list-row {
          border-bottom: 1px solid rgba(15, 23, 42, 0.06);
        }
        .sip-removed-list-row:last-child {
          border-bottom: none;
        }
        .sip-removed-url-pill {
          font-size: 0.75rem;
          word-break: break-all;
          background: rgba(241, 65, 108, 0.06);
          border-radius: 8px;
          padding: 0.4rem 0.55rem;
          line-height: 1.45;
        }
      `}</style>

      <div className="sip-wrap sip-sections-enter">
        <header className="sip-hero mb-3 mb-md-4">
          <button type="button" className="sip-back" onClick={() => router.push("/shuffle-import")}>
            <Icon icon="mdi:arrow-left" style={{ fontSize: 18 }} />
            Shuffle import
          </button>

          <div className="sip-hero-main">
            <div className="sip-hero-text">
              <div className="sip-title-row">
                <div className="sip-icon-box" aria-hidden>
                  <Icon icon="mdi:image-multiple-outline" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <p className="sip-title">{title}</p>
                  {subtitle ? <p className="sip-sub">{subtitle}</p> : null}
                </div>
              </div>
            </div>

            <div className="sip-hero-actions">
              <span className="sip-count-badge">
                {urls.length} active · {removedBin.length} removed
              </span>
              <div className="sip-action-btns">
                <button type="button" className="btn btn-outline-secondary" onClick={() => router.push("/shuffle-import")}>
                  Cancel
                </button>
                <button type="button" className="btn btn-primary" onClick={applyAndBack}>
                  <Icon icon="mdi:check" className="me-1" style={{ fontSize: 18 }} />
                  Apply & return
                </button>
              </div>
            </div>
          </div>
        </header>

        {urls.length === 0 ? (
          <div className="text-center py-5 rounded-3 border border-dashed border-2 bg-light bg-opacity-50">
            <p className="text-muted small mb-0">No images left in this list.</p>
            <p className="text-muted small mt-2 mb-0">
              Removed URLs are kept below — use <strong>Apply &amp; return</strong> to sync the active list and send
              removed URLs to the bin on the main page.
            </p>
            <button
              type="button"
              className="btn btn-primary mt-3"
              style={{ borderRadius: 10, fontSize: "0.8125rem", fontWeight: 600 }}
              onClick={applyAndBack}
            >
              Apply & return
            </button>
          </div>
        ) : (
          <div className="sip-grid-wrap">
            <div className="sip-grid">
              {urls.map((u, index) => {
                const src = getImageUrl(u);
                return (
                  <div
                    key={`${index}-${u.slice(0, 32)}`}
                    className="sip-tile card h-100 radius-12 p-0 overflow-hidden position-relative"
                  >
                    <button
                      type="button"
                      className="btn btn-link position-absolute top-0 end-0 m-2 p-0 rounded-circle bg-white shadow-sm d-flex align-items-center justify-content-center"
                      style={{ width: 34, height: 34, zIndex: 2 }}
                      title="Preview"
                      onClick={() => setPreviewUrl(src)}
                    >
                      <Icon icon="mdi:magnify-plus-outline" style={{ fontSize: 20 }} className="text-primary" />
                    </button>
                    <div
                      className="sip-tile-media card-body p-0 gradient-overlay bottom-0 start-0 position-relative"
                      style={{ aspectRatio: "2 / 3", overflow: "hidden", cursor: "pointer" }}
                      onClick={() => setPreviewUrl(src)}
                      role="presentation"
                    >
                      <img
                        src={src}
                        alt=""
                        className="w-100 h-100 object-fit-cover"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          e.currentTarget.style.opacity = 0.35;
                        }}
                      />
                    </div>
                    <div className="sip-tile-actions">
                      <button
                        type="button"
                        className="btn btn-danger sip-del-btn"
                        onClick={() => removeAt(index)}
                      >
                        <Icon
                          icon={
                            payload?.mode === "deletedBin"
                              ? "mdi:delete-outline"
                              : "mdi:archive-arrow-down-outline"
                          }
                          style={{ fontSize: 16 }}
                        />
                        {payload?.mode === "deletedBin" ? "Remove from bin" : "Remove to bin"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {removedBin.length > 0 && (
          <section className="sip-removed-card sip-sections-enter" aria-label="Removed image URLs">
            <div className="sip-removed-head">
              <div>
                <h2 className="h6 fw-bold text-dark mb-1 d-flex align-items-center gap-2">
                  <Icon icon="mdi:archive-outline" className="text-danger" style={{ fontSize: 22 }} />
                  Removed URLs
                </h2>
                <p className="text-muted small mb-0">
                  {payload?.mode === "deletedBin" ? (
                    <>
                      URLs you move here are removed from the bin when you <strong>Apply &amp; return</strong> (not
                      merged back into the main list).
                    </>
                  ) : (
                    <>
                      Each row shows the full URL. Use Preview for the image, Copy for one link, or Delete to drop it
                      from this list permanently. <strong>Apply &amp; return</strong> sends the rest to the main page
                      bin.
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline-dark btn-sm fw-semibold d-inline-flex align-items-center gap-2"
                onClick={copyAllRemoved}
              >
                <Icon icon="mdi:content-copy" style={{ fontSize: 18 }} />
                Copy all URLs
              </button>
            </div>
            <div className="sip-removed-list">
              {removedBin.map((u, idx) => {
                const src = getImageUrl(u);
                return (
                  <div
                    key={`${idx}-${String(u).slice(0, 64)}`}
                    className="sip-removed-list-row d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center gap-2 gap-sm-3 px-3 py-2"
                  >
                    <div className="flex-grow-1 font-monospace text-muted sip-removed-url-pill mb-0">{u}</div>
                    <div className="d-flex flex-wrap align-items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm py-1 px-2 d-inline-flex align-items-center gap-1"
                        onClick={() => setPreviewUrl(src)}
                        title="Preview image"
                      >
                        <Icon icon="mdi:image-outline" style={{ fontSize: 18 }} />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm py-1 px-2 d-inline-flex align-items-center gap-1"
                        onClick={() => copyOneRemoved(u)}
                        title="Copy this URL"
                      >
                        <Icon icon="mdi:content-copy" style={{ fontSize: 18 }} />
                        <span>Copy</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm py-1 px-2 d-inline-flex align-items-center gap-1"
                        onClick={() => purgeFromRemovedBin(idx)}
                        title="Permanently remove from this list"
                      >
                        <Icon icon="mdi:delete-outline" style={{ fontSize: 18 }} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <Modal show={!!previewUrl} onHide={() => setPreviewUrl(null)} centered className="sip-full-preview-modal" size="lg">
        <Modal.Header closeButton className="border-0 py-2 bg-dark text-white">
          <Modal.Title as="div" className="fs-6 mb-0">
            Preview
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-2 bg-dark d-flex justify-content-center align-items-center" style={{ minHeight: "40vh" }}>
          {previewUrl && (
            <img
              src={previewUrl}
              alt=""
              className="img-fluid rounded-2"
              style={{ maxHeight: "min(78vh, 900px)", width: "auto", maxWidth: "100%", objectFit: "contain" }}
            />
          )}
        </Modal.Body>
      </Modal>
    </>
  );
}
