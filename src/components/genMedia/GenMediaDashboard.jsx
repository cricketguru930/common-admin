"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import useGenMediaInfiniteScroll from "@/hook/useGenMediaInfiniteScroll";
import { useDebounce } from "@/hook/useDebounce";
import GenMediaFilters from "./GenMediaFilters";
import moment from "moment";
import { Modal } from "react-bootstrap";
import { useImageUrl } from "@/lib/imageUtils";
import axiosInstance from "@/axiosInstance/axiosInstance";
import Swal from "sweetalert2";
import toast from "react-hot-toast";
import { useApp } from "@/context/AppContext";

/** Shown when URL is missing or the browser fails to decode the image (wrong host, 404 HTML, CORS, deleted file). */
const imageUnavailable = (
  <div
    className="d-flex flex-column align-items-center justify-content-center w-100 h-100 px-2 text-center"
    style={{ minHeight: 80 }}
  >
    <Icon icon="mdi:image-off-outline" style={{ fontSize: 36, color: "#9CA3AF" }} aria-hidden />
    <span className="small mt-2" style={{ color: "#6B7280" }}>
      Couldn&apos;t load image
    </span>
  </div>
);

// Lazy-load: only render img when in viewport. Browser caches by URL — use stable URLs for cache hits.
const LazyImage = ({ src, alt, className, style, onError, ...rest }) => {
  const [isInView, setIsInView] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    setLoadFailed(false);
    setHasLoaded(false);
  }, [src]);

  useEffect(() => {
    if (!src) return;
    const el = wrapperRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsInView(true);
      },
      { rootMargin: "150px", threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [src]);

  const wrapperStyle = {
    width: "100%",
    height: "100%",
    minHeight: 220,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    ...style,
  };

  if (!src) {
    return (
      <div className={className} style={wrapperStyle}>
        <span className="small text-muted">No image</span>
      </div>
    );
  }

  if (!isInView) {
    return (
      <div
        ref={wrapperRef}
        className={className}
        style={{
          ...wrapperStyle,
          background: "linear-gradient(180deg, #F3F4F6 0%, #E5E7EB 100%)",
        }}
      >
        <Icon icon="mdi:image-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} aria-hidden />
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div ref={wrapperRef} className={className} style={wrapperStyle}>
        {imageUnavailable}
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className={className} style={wrapperStyle}>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="w-100 h-100 object-fit-contain"
        style={{ opacity: hasLoaded ? 1 : 0.85, transition: "opacity 0.2s ease" }}
        onLoad={() => setHasLoaded(true)}
        onError={(e) => {
          e.currentTarget.onerror = null;
          setLoadFailed(true);
          onError?.(e);
        }}
        {...rest}
      />
    </div>
  );
};

const GenMediaModalImage = ({ url, alt }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  if (!url) {
    return <span className="text-muted small">No image</span>;
  }
  if (failed) {
    return imageUnavailable;
  }
  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      style={{
        width: "100%",
        height: "100%",
        objectFit: "contain",
        maxHeight: "100%",
        display: "block",
      }}
      onError={(e) => {
        e.currentTarget.onerror = null;
        setFailed(true);
      }}
    />
  );
};

const GenMediaModalVideo = ({ url, title }) => {
  if (!url) {
    return <span className="text-muted small">No video</span>;
  }
  return (
    <video
      src={url}
      controls
      muted
      playsInline
      preload="metadata"
      title={title}
      style={{
        width: "100%",
        maxHeight: "min(70vh, 520px)",
        objectFit: "contain",
        display: "block",
        borderRadius: 8,
        background: "#0f172a",
      }}
    />
  );
};

// Scroll to Top Button Component
const ScrollToTopButton = () => {
  const [showScrollToTop, setShowScrollToTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      if (window.pageYOffset > 300) {
        setShowScrollToTop(true);
      } else {
        setShowScrollToTop(false);
      }
    };

    window.addEventListener("scroll", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  return (
    <>
      {showScrollToTop && (
        <button
          onClick={scrollToTop}
          className="btn btn-primary rounded-circle d-flex align-items-center justify-content-center"
          style={{
            position: "fixed",
            bottom: "30px",
            right: "30px",
            width: "50px",
            height: "50px",
            zIndex: 1000,
            boxShadow: "0 4px 12px rgba(72, 127, 255, 0.4)",
            transition: "all 0.3s ease",
            background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
            border: "none",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "translateY(-5px)";
            e.currentTarget.style.boxShadow = "0 6px 20px rgba(72, 127, 255, 0.5)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = "0 4px 12px rgba(72, 127, 255, 0.4)";
          }}
          title="Scroll to top"
        >
          <Icon icon="mdi:arrow-up" className="text-white" style={{ fontSize: "24px" }} />
        </button>
      )}
    </>
  );
};

const LazyVideo = ({ src, title, className, style }) => {
  const [isInView, setIsInView] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!src) return;
    const el = wrapperRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsInView(true);
      },
      { rootMargin: "150px", threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [src]);

  const wrapperStyle = {
    width: "100%",
    height: "100%",
    minHeight: 220,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    background: "linear-gradient(180deg, #0f172a 0%, #1e293b 100%)",
    ...style,
  };

  if (!src) {
    return (
      <div className={className} style={wrapperStyle}>
        <span className="small text-muted">No video</span>
      </div>
    );
  }

  if (!isInView) {
    return (
      <div
        ref={wrapperRef}
        className={className}
        style={{
          ...wrapperStyle,
          background: "linear-gradient(180deg, #1e293b 0%, #334155 100%)",
        }}
      >
        <Icon icon="mdi:video-outline" style={{ fontSize: "36px", color: "#94a3b8" }} aria-hidden />
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className={className} style={wrapperStyle}>
      <video
        src={src}
        controls
        muted
        playsInline
        preload="metadata"
        title={title}
        className="w-100 h-100"
        style={{ objectFit: "contain", maxHeight: 220 }}
      />
    </div>
  );
};

const IMAGE_COLUMNS = [
  { key: "userImage", label: "User", icon: "mdi:account", media: "image" },
  { key: "referenceImage", label: "Reference", icon: "mdi:image-multiple", media: "image" },
  { key: "generatedImage", label: "Generated", icon: "mdi:auto-fix", media: "image" },
];

const VIDEO_COLUMNS = [
  { key: "userImage", label: "User", icon: "mdi:account", media: "image" },
  { key: "referenceVideoUrl", label: "Source video", icon: "mdi:movie-open-outline", media: "video" },
  { key: "generatedVideo", label: "Result", icon: "mdi:play-network-outline", media: "video" },
];

const KISSING_COLUMNS = [
  { key: "userImage", label: "Portrait 1", icon: "mdi:account", media: "image" },
  { key: "referenceImage", label: "Portrait 2", icon: "mdi:account-switch", media: "image" },
  { key: "generatedVideo", label: "Generated", icon: "mdi:movie-roll", media: "video" },
];

const MEDIA_TABS = [
  { id: "image", label: "Image face swap", icon: "mdi:image-multiple-outline" },
  { id: "imageCreation", label: "Image creation", icon: "mdi:image-edit-outline" },
  { id: "video", label: "Video face swap", icon: "mdi:video-outline" },
  { id: "kissing", label: "Kissing", icon: "mdi:heart-outline" },
];

function columnsForMediaTab(tab) {
  if (tab === "video") return VIDEO_COLUMNS;
  if (tab === "kissing") return KISSING_COLUMNS;
  return IMAGE_COLUMNS;
}

const formatIST = (isoString) =>
  moment.utc(isoString).utcOffset("+05:30").format("DD MMM YYYY, hh:mm A");

/** Credits charged for this row (Ad / reward = -1 → no pill; TV badge shown instead). */
function creditsDisplay(usedCreditPoints) {
  const n = Number(usedCreditPoints);
  if (!Number.isFinite(n)) return null;
  if (n === -1) return null;
  return n === 1 ? "1 credit" : `${n} credits`;
}

const GenMediaDashboard = () => {
  const getImageUrl = useImageUrl();
  const { selectedApp } = useApp();
  const sentinelRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState(null);
  const [customDateRange, setCustomDateRange] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [sortOrder, setSortOrder] = useState("desc");
  const [selectedImage, setSelectedImage] = useState(null);
  const [hoveredCell, setHoveredCell] = useState(null);
  const [mediaTab, setMediaTab] = useState("image");

  const debouncedSearch = useDebounce(searchQuery, 400);

  // Infinite scroll: 24 per page, load more when sentinel is visible
  const {
    data: paginatedData,
    totalCount,
    hasMore,
    isLoading,
    isLoadingMore,
    error,
    loadMore,
    mutate: refreshList,
    isRefreshing = false,
    pageSize,
  } = useGenMediaInfiniteScroll(
    sortOrder,
    debouncedSearch,
    dateFilter,
    customDateRange,
    dateRange,
    selectedApp?.packageName ?? null,
    mediaTab
  );

  useEffect(() => {
    setSelectedImage(null);
  }, [mediaTab]);

  // Trigger loadMore when sentinel enters viewport
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || isLoading || isLoadingMore) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore();
      },
      { rootMargin: "200px", threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, isLoading, isLoadingMore, loadMore]);

  const handleImageClick = (item) => {
    setSelectedImage(item);
  };

  const handleCloseModal = () => {
    setSelectedImage(null);
  };

  const handleDeleteMedia = (item, e) => {
    e.stopPropagation();

    let isSoftDelete = true;

    const deleteEndpoint =
      mediaTab === "video"
        ? `admin/deleteVideoFaceSwap/${item._id}`
        : mediaTab === "kissing"
          ? `admin/deleteAiKissingVideo/${item._id}`
          : `admin/deleteGenMedia/${item._id}`;

    const kindLabel =
      mediaTab === "video"
        ? "this video face swap"
        : mediaTab === "kissing"
          ? "this kissing job"
          : mediaTab === "imageCreation"
            ? "this image creation"
            : "this generated media";

    const previewUrl = getImageUrl(
      item.generatedImage || item.userImage || item.referenceImage || ""
    );

    const previewBlock = previewUrl
      ? `<div style="width: 100%; aspect-ratio: 2/3; overflow: hidden; border-radius: 8px;">
              <img src="${previewUrl}" alt="${item.taskId || ""}" style="width: 100%; height: 100%; object-fit: cover;">
            </div>`
      : `<p class="text-muted small mb-0">No preview image for this row.</p>`;

    Swal.fire({
      icon: "warning",
      title: "Delete from admin",
      html: `
        <div class="text-start">
          <p class="mb-3"><strong>Are you sure you want to delete ${kindLabel}?</strong></p>
          <div class="mb-3" style="max-height: 200px; overflow-y: auto; border: 1px solid #e9ecef; padding: 10px; border-radius: 8px;">
            ${previewBlock}
            <p class="mt-2 mb-0"><strong>Task ID:</strong> ${item.taskId || "N/A"}</p>
            <p class="mb-0"><strong>Date:</strong> ${moment(item.createdAt).format("DD MMM YYYY")}</p>
          </div>
          <div class="form-check mb-2">
            <input class="form-check-input" type="checkbox" id="permanentDeleteGenMedia" style="cursor: pointer;">
            <label class="form-check-label" for="permanentDeleteGenMedia" style="cursor: pointer;">
              <strong>Permanent Delete</strong>
            </label>
          </div>
          <p id="deleteHelperGenMedia" class="text-success mb-0" style="font-size: 13px;">
            ✓ Soft delete - can be restored later
          </p>
        </div>
      `,
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
      showCancelButton: true,
      confirmButtonColor: "#f1416c",
      cancelButtonColor: "#6c757d",
      showLoaderOnConfirm: true,
      didOpen: () => {
        const checkbox = document.getElementById("permanentDeleteGenMedia");
        const helper = document.getElementById("deleteHelperGenMedia");

        if (checkbox && helper) {
          checkbox.addEventListener("change", (ev) => {
            isSoftDelete = !ev.target.checked;
            if (ev.target.checked) {
              helper.textContent = "⚠️ This will permanently delete from database";
              helper.className = "text-danger";
            } else {
              helper.textContent = "✓ Soft delete - can be restored later";
              helper.className = "text-success";
            }
          });
        }
      },
      preConfirm: () => {
        return { isSoftDelete };
      },
      allowOutsideClick: () => !Swal.isLoading(),
    }).then(async (result) => {
      if (result.isConfirmed && result.value) {
        try {
          await axiosInstance.delete(deleteEndpoint, {
            data: {
              isSoftDelete: result.value.isSoftDelete,
            },
          });

          toast.success(
            result.value.isSoftDelete ? "Soft deleted successfully" : "Permanently deleted successfully"
          );
          refreshList();
        } catch (error) {
          toast.error(error?.response?.data?.message || "Delete failed");
        }
      }
    });
  };

  if (error) {
    return (
      <div className="card radius-12">
        <div className="card-body p-24 text-center">
          <Icon
            icon="mdi:alert-circle"
            className="text-danger"
            style={{ fontSize: "48px" }}
          />
          <h5 className="mt-3">Error Loading Data</h5>
          <p className="text-muted">{error.message || "Failed to fetch data"}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Filters */}
      <GenMediaFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        dateFilter={dateFilter}
        onDateFilterChange={setDateFilter}
        customDateRange={customDateRange}
        onCustomDateRangeChange={setCustomDateRange}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        sortOrder={sortOrder}
        onSortOrderChange={setSortOrder}
        totalCount={totalCount}
      />

      {/* Main Content — same UI as user page Generated media */}
      <div className="card radius-12">
        <div className="card-body p-24">
          <div
            className="d-flex flex-wrap gap-2 p-2 mb-4 rounded-3"
            style={{ background: "#F3F4F6", border: "1px solid #E5E7EB" }}
            role="tablist"
            aria-label="Generated media type"
          >
            {MEDIA_TABS.map((t) => {
              const active = mediaTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMediaTab(t.id)}
                  className="btn btn-sm d-inline-flex align-items-center gap-2 border-0"
                  style={{
                    borderRadius: 10,
                    fontWeight: 600,
                    fontSize: "0.8125rem",
                    padding: "10px 16px",
                    color: active ? "#fff" : "#4B5563",
                    background: active
                      ? "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)"
                      : "transparent",
                    boxShadow: active ? "0 4px 12px rgba(72, 127, 255, 0.35)" : "none",
                  }}
                >
                  <Icon icon={t.icon} style={{ fontSize: "18px" }} />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
            <h6 className="mb-0 fw-semibold d-flex align-items-center gap-2" style={{ color: "#1F2937", fontSize: "1.0625rem" }}>
              <span className="d-inline-flex align-items-center justify-content-center rounded-2" style={{ width: 36, height: 36, background: "linear-gradient(135deg, rgba(72, 127, 255, 0.12) 0%, rgba(139, 92, 246, 0.1) 100%)" }}>
                <Icon icon="mdi:image-multiple-outline" style={{ fontSize: "20px", color: "#487FFF" }} />
              </span>
              Generated media
            </h6>
            <div className="d-flex align-items-center gap-2">
              {!isLoading && paginatedData.length > 0 && (
                <span className="small text-muted">
                  {totalCount} item{totalCount !== 1 ? "s" : ""}
                </span>
              )}
              <button
                type="button"
                onClick={() => refreshList()}
                disabled={isRefreshing || isLoading}
                className="btn btn-sm btn-light border d-flex align-items-center gap-2"
                style={{ borderRadius: "10px" }}
                title="Refresh to fetch latest data"
              >
                <Icon
                  icon={isRefreshing ? "svg-spinners:90-ring-with-bg" : "mdi:refresh"}
                  style={{ fontSize: "18px" }}
                />
                <span>{isRefreshing ? "Refreshing…" : "Refresh"}</span>
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status" />
              <p className="mt-2 mb-0 text-muted small">Loading…</p>
            </div>
          ) : paginatedData.length === 0 ? (
            <div className="text-center py-5 rounded-3" style={{ background: "#F9FAFB", border: "1px dashed #E5E7EB" }}>
              <div className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 72, height: 72, background: "#fff", border: "1px solid #E5E7EB" }}>
                <Icon
                  icon={
                    mediaTab === "video"
                      ? "mdi:video-off-outline"
                      : mediaTab === "kissing"
                        ? "mdi:heart-broken-outline"
                        : mediaTab === "imageCreation"
                          ? "mdi:image-edit-outline"
                          : "mdi:image-off-outline"
                  }
                  style={{ fontSize: "32px", color: "#9CA3AF" }}
                />
              </div>
              <p className="mb-0 text-muted fw-medium">
                {mediaTab === "video"
                  ? "No video face swaps found"
                  : mediaTab === "kissing"
                    ? "No kissing jobs found"
                    : mediaTab === "imageCreation"
                      ? "No image creations found"
                      : "No images found"}
              </p>
              <p className="mb-0 small text-muted mt-1">
                {mediaTab === "video"
                  ? "Completed video face swaps will show here."
                  : mediaTab === "kissing"
                    ? "AI kissing generations will show here."
                    : mediaTab === "imageCreation"
                      ? "Prompt-based image creations will appear here."
                      : "Generated images will appear here."}
              </p>
            </div>
          ) : (
            <div className="d-flex flex-column gap-4">
              {paginatedData.map((item) => {
                const columns = columnsForMediaTab(mediaTab);
                const isAd = Number(item.usedCreditPoints) === -1;
                return (
                  <div
                    key={item._id}
                    className="rounded-3 overflow-hidden position-relative"
                    style={{
                      background: "#fff",
                      boxShadow: "0 4px 14px rgba(72, 127, 255, 0.08), 0 2px 6px rgba(0,0,0,0.04)",
                      border: "1px solid rgba(72, 127, 255, 0.2)",
                      borderLeft: "4px solid #8B5CF6",
                    }}
                  >
                    {/* Top bar: left = profile + time, center = category, right = Ad + delete */}
                    <div
                      className="d-flex align-items-center justify-content-between gap-3 px-3"
                      style={{
                        minHeight: 48,
                        background: "linear-gradient(90deg, rgba(139, 92, 246, 0.08) 0%, rgba(72, 127, 255, 0.06) 40%, rgba(236, 72, 153, 0.04) 100%)",
                        borderBottom: "1px solid rgba(139, 92, 246, 0.2)",
                      }}
                    >
                      {/* Left: profile + time + credits */}
                      <div className="d-flex align-items-center gap-2 flex-shrink-0 flex-wrap">
                        {(item.createdBy || item.userId) && (
                          <Link
                            href={`/user-details/${item.createdBy || item.userId}?returnTo=${encodeURIComponent("/genmedia-list")}`}
                            className="border-0 rounded-circle d-flex align-items-center justify-content-center text-decoration-none flex-shrink-0"
                            style={{
                              width: 32,
                              height: 32,
                              background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                              boxShadow: "0 2px 8px rgba(72, 127, 255, 0.4)",
                              cursor: "pointer",
                              transition: "all 0.25s ease",
                              color: "#fff",
                            }}
                            title="View user profile"
                            onMouseEnter={(e) => {
                              e.currentTarget.style.transform = "scale(1.08)";
                              e.currentTarget.style.boxShadow = "0 3px 12px rgba(72, 127, 255, 0.5)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = "scale(1)";
                              e.currentTarget.style.boxShadow = "0 2px 8px rgba(72, 127, 255, 0.4)";
                            }}
                          >
                            <Icon icon="mdi:account" style={{ fontSize: "16px" }} />
                          </Link>
                        )}
                        <span
                          className="d-inline-flex align-items-center gap-1 small"
                          style={{ color: "#5B21B6", fontWeight: 500, fontSize: "0.75rem" }}
                          title={formatIST(item.createdAt)}
                        >
                          <Icon icon="mdi:clock-outline" style={{ fontSize: "12px", color: "#8B5CF6" }} />
                          {formatIST(item.createdAt)}
                        </span>
                        {creditsDisplay(item.usedCreditPoints) && (
                          <span
                            className="d-inline-flex align-items-center gap-1 rounded-pill px-2 py-1"
                            style={{
                              background: "linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(234, 88, 12, 0.12) 100%)",
                              color: "#B45309",
                              fontWeight: 700,
                              fontSize: "0.75rem",
                              border: "1px solid rgba(245, 158, 11, 0.4)",
                            }}
                            title="Credits used for this creation"
                          >
                            <Icon icon="mdi:star-circle-outline" style={{ fontSize: "14px" }} />
                            {creditsDisplay(item.usedCreditPoints)}
                          </span>
                        )}
                      </div>

                      {/* Center: category name from catalog, or "Custom face swap" for ad-hoc reference images */}
                      <div className="d-flex align-items-center justify-content-center flex-grow-1 min-w-0">
                        {(() => {
                          const rawSourceLabel =
                            mediaTab === "imageCreation"
                              ? item.prompt?.trim() || item.mediaSourceLabel || "Image creation"
                              : item.mediaSourceLabel ||
                                item.categoryName ||
                                item.filterName ||
                                "Custom face swap";
                          const sourceLabel =
                            rawSourceLabel.length > 48
                              ? `${rawSourceLabel.slice(0, 48)}…`
                              : rawSourceLabel;
                          const isCustom =
                            mediaTab !== "imageCreation" && sourceLabel === "Custom face swap";
                          return (
                            <span
                              className="d-inline-flex align-items-center gap-1 rounded-pill px-2 py-1 text-truncate"
                              style={{
                                background: isCustom
                                  ? "linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(234, 88, 12, 0.12) 100%)"
                                  : "linear-gradient(135deg, rgba(72, 127, 255, 0.18) 0%, rgba(59, 130, 246, 0.15) 100%)",
                                color: isCustom ? "#9A3412" : "#1D4ED8",
                                fontWeight: 600,
                                fontSize: "0.75rem",
                                border: isCustom
                                  ? "1px solid rgba(245, 158, 11, 0.45)"
                                  : "1px solid rgba(72, 127, 255, 0.35)",
                                maxWidth: "220px",
                              }}
                              title={item.taskId ? `Task: ${item.taskId}` : rawSourceLabel}
                            >
                              <Icon
                                icon={
                                  isCustom
                                    ? "mdi:face-man-profile"
                                    : mediaTab === "imageCreation"
                                      ? "mdi:image-edit-outline"
                                      : "mdi:shape-outline"
                                }
                                style={{ fontSize: "12px", flexShrink: 0 }}
                              />
                              <span className="text-truncate">{sourceLabel}</span>
                            </span>
                          );
                        })()}
                      </div>

                      {/* Right: Ad + delete */}
                      <div className="d-flex align-items-center gap-2 flex-shrink-0">
                        {isAd && (
                          <div
                            className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                            style={{
                              width: 32,
                              height: 32,
                              background: "linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)",
                              boxShadow: "0 2px 8px rgba(245, 158, 11, 0.4)",
                              color: "#fff",
                            }}
                            title="Generated using Ad"
                          >
                            <Icon icon="mdi:television" style={{ fontSize: "16px" }} />
                          </div>
                        )}
                        <button
                            type="button"
                            onClick={(e) => handleDeleteMedia(item, e)}
                            className="border-0 rounded-circle d-flex align-items-center justify-content-center"
                            style={{
                              width: 32,
                              height: 32,
                              background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                              boxShadow: "0 2px 8px rgba(239, 68, 68, 0.4)",
                              cursor: "pointer",
                              transition: "all 0.25s ease",
                              color: "#fff",
                            }}
                            title="Delete"
                            onMouseEnter={(e) => {
                              e.currentTarget.style.transform = "scale(1.08)";
                              e.currentTarget.style.boxShadow = "0 3px 12px rgba(239, 68, 68, 0.5)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = "scale(1)";
                              e.currentTarget.style.boxShadow = "0 2px 8px rgba(239, 68, 68, 0.4)";
                            }}
                          >
                            <Icon icon="mdi:delete-outline" style={{ fontSize: "16px" }} />
                          </button>
                      </div>
                    </div>

                    <div className="row g-0">
                      {columns.map(({ key, label, icon, media }, colIdx) => {
                        const src = item[key];
                        const resolvedUrl = src ? getImageUrl(src) : "";
                        return (
                          <div
                            key={key}
                            className="col-12 col-md-4 d-flex flex-column"
                            style={{
                              borderRight:
                                colIdx < columns.length - 1 ? "1px solid rgba(139, 92, 246, 0.15)" : undefined,
                              minHeight: 0,
                            }}
                          >
                            <div
                              className="d-flex align-items-center gap-2 px-3 flex-shrink-0"
                              style={{
                                height: 40,
                                background: "linear-gradient(135deg, rgba(72, 127, 255, 0.07) 0%, rgba(139, 92, 246, 0.06) 100%)",
                                borderBottom: "1px solid rgba(139, 92, 246, 0.12)",
                              }}
                            >
                              <Icon icon={icon} style={{ fontSize: "16px", color: "#7C3AED" }} />
                              <span className="fw-semibold" style={{ fontSize: "0.8125rem", color: "#5B21B6" }}>{label}</span>
                            </div>
                            <div
                              className="position-relative d-flex align-items-center justify-content-center overflow-hidden flex-shrink-0"
                              style={{
                                width: "100%",
                                height: 220,
                                background: "linear-gradient(180deg, #FAFAFA 0%, #F5F3FF 100%)",
                                cursor: src ? "pointer" : "default",
                                border: "1px solid transparent",
                                borderLeft: "none",
                                borderRight: "none",
                                borderBottom: "none",
                                boxShadow: "inset 0 1px 2px rgba(139, 92, 246, 0.06)",
                              }}
                              onClick={() => src && handleImageClick(item)}
                              role={src ? "button" : undefined}
                              tabIndex={src ? 0 : undefined}
                              onKeyDown={(e) => {
                                if (src && (e.key === "Enter" || e.key === " ")) {
                                  e.preventDefault();
                                  handleImageClick(item);
                                }
                              }}
                              onMouseEnter={() => src && setHoveredCell(`${item._id}-${key}`)}
                              onMouseLeave={() => setHoveredCell(null)}
                            >
                              {src ? (
                                <>
                                  {media === "video" ? (
                                    <LazyVideo
                                      src={resolvedUrl}
                                      title={label}
                                      className="w-100 h-100"
                                      style={{
                                        transition: "transform 0.25s ease",
                                        transform: hoveredCell === `${item._id}-${key}` ? "scale(1.02)" : "scale(1)",
                                      }}
                                    />
                                  ) : (
                                    <LazyImage
                                      src={resolvedUrl}
                                      alt={label}
                                      className="w-100 h-100 object-fit-contain"
                                      style={{
                                        transition: "transform 0.25s ease",
                                        transform: hoveredCell === `${item._id}-${key}` ? "scale(1.05)" : "scale(1)",
                                      }}
                                    />
                                  )}
                                  <div
                                    className="position-absolute bottom-0 end-0 m-2 rounded-2 d-flex align-items-center justify-content-center border-0"
                                    style={{
                                      width: 34,
                                      height: 34,
                                      background: "rgba(139, 92, 246, 0.8)",
                                      color: "#fff",
                                      opacity: hoveredCell === `${item._id}-${key}` ? 1 : 0,
                                      transition: "opacity 0.2s",
                                      boxShadow: "0 2px 8px rgba(139, 92, 246, 0.4)",
                                    }}
                                    title="View details"
                                  >
                                    <Icon icon="mdi:magnify-plus-outline" style={{ fontSize: "16px" }} />
                                  </div>
                                </>
                              ) : (
                                <span className="small text-muted">{media === "video" ? "No video" : "No image"}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Infinite scroll sentinel + footer */}
          {!isLoading && paginatedData.length > 0 && (
            <>
              <div
                ref={sentinelRef}
                aria-hidden
                style={{
                  minHeight: 1,
                  paddingTop: hasMore ? 24 : 0,
                  paddingBottom: hasMore ? 24 : 0,
                }}
              />
              <div
                className="d-flex align-items-center justify-content-center flex-column gap-2 py-4"
                style={{ borderTop: "1px solid #E5E7EB" }}
              >
                {isLoadingMore && (
                  <div className="d-flex align-items-center gap-2 text-primary">
                    <div className="spinner-border spinner-border-sm" role="status" aria-label="Loading more" />
                    <span className="small fw-medium">Loading more…</span>
                  </div>
                )}
                {!isLoadingMore && (
                  <span className="small text-muted">
                    {totalCount > 0
                      ? `Showing ${paginatedData.length} of ${totalCount} items · scroll for more`
                      : `${paginatedData.length} item${paginatedData.length !== 1 ? "s" : ""}`}
                  </span>
                )}
                {!hasMore && paginatedData.length > 0 && totalCount > 0 && (
                  <span className="badge bg-light text-dark border px-3 py-2">
                    All caught up
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Scroll to Top Button */}
      <ScrollToTopButton />

      {/* Image Details Modal */}
      <Modal
        show={!!selectedImage}
        onHide={handleCloseModal}
        centered
        size="xl"
        className="image-details-modal-modern"
        style={{ zIndex: 1055 }}
      >
        <Modal.Header 
          closeButton 
          className="border-0"
          style={{
            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(108, 92, 231, 0.1) 100%)",
            padding: "24px 28px",
            borderRadius: "12px 12px 0 0",
          }}
        >
          <Modal.Title 
            style={{
              fontSize: "22px",
              fontWeight: "600",
              color: "#2d3748",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            {selectedImage ? (
              <>
                <Icon
                  icon={
                    selectedImage.mediaKind === "video"
                      ? "mdi:video-outline"
                      : selectedImage.mediaKind === "kissing"
                        ? "mdi:heart-outline"
                        : selectedImage.mediaKind === "imageCreation"
                          ? "mdi:image-edit-outline"
                          : "mdi:image-multiple-outline"
                  }
                  style={{ fontSize: "28px", color: "#487FFF" }}
                />
                {selectedImage.mediaKind === "video"
                  ? "Video face swap details"
                  : selectedImage.mediaKind === "kissing"
                    ? "Kissing job details"
                    : selectedImage.mediaKind === "imageCreation"
                      ? "Image creation details"
                      : "Image details"}
              </>
            ) : (
              <>
                <Icon icon="mdi:image-multiple-outline" style={{ fontSize: "28px", color: "#487FFF" }} />
                Details
              </>
            )}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ padding: "28px" }}>
          {selectedImage && (
            <>
              <div className="row g-4 mb-4">
                {selectedImage.mediaKind === "video" ? (
                  <>
                    <div className="col-md-4">
                      <div className="text-center mb-3">
                        <Icon icon="mdi:account" style={{ fontSize: "20px", color: "#487FFF", marginRight: "8px" }} />
                        <h6 className="mb-0 fw-semibold" style={{ color: "#2d3748", fontSize: "15px" }}>
                          User (face)
                        </h6>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          minHeight: "320px",
                          maxHeight: "500px",
                          overflow: "hidden",
                          borderRadius: "12px",
                          backgroundColor: "#f8f9fa",
                          border: "2px solid #e9ecef",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "12px",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                        }}
                      >
                        <GenMediaModalImage url={getImageUrl(selectedImage.userImage)} alt="User" />
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="text-center mb-3">
                        <Icon icon="mdi:movie-open-outline" style={{ fontSize: "20px", color: "#487FFF", marginRight: "8px" }} />
                        <h6 className="mb-0 fw-semibold" style={{ color: "#2d3748", fontSize: "15px" }}>
                          Source video
                        </h6>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          minHeight: "320px",
                          maxHeight: "500px",
                          overflow: "hidden",
                          borderRadius: "12px",
                          backgroundColor: "#0f172a",
                          border: "2px solid #e9ecef",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "12px",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                        }}
                      >
                        <GenMediaModalVideo
                          url={getImageUrl(selectedImage.referenceVideoUrl || selectedImage.videoUrl)}
                          title="Source"
                        />
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="text-center mb-3">
                        <Icon icon="mdi:play-network-outline" style={{ fontSize: "20px", color: "#487FFF", marginRight: "8px" }} />
                        <h6 className="mb-0 fw-semibold" style={{ color: "#2d3748", fontSize: "15px" }}>
                          Result
                        </h6>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          minHeight: "320px",
                          maxHeight: "500px",
                          overflow: "hidden",
                          borderRadius: "12px",
                          backgroundColor: "#0f172a",
                          border: "2px solid #e9ecef",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "12px",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                        }}
                      >
                        <GenMediaModalVideo url={getImageUrl(selectedImage.generatedVideo)} title="Result" />
                      </div>
                    </div>
                  </>
                ) : selectedImage.mediaKind === "kissing" ? (
                  <>
                    <div className="col-md-4">
                      <div className="text-center mb-3">
                        <Icon icon="mdi:account" style={{ fontSize: "20px", color: "#487FFF", marginRight: "8px" }} />
                        <h6 className="mb-0 fw-semibold" style={{ color: "#2d3748", fontSize: "15px" }}>
                          Portrait 1
                        </h6>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          minHeight: "320px",
                          maxHeight: "500px",
                          overflow: "hidden",
                          borderRadius: "12px",
                          backgroundColor: "#f8f9fa",
                          border: "2px solid #e9ecef",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "12px",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                        }}
                      >
                        <GenMediaModalImage url={getImageUrl(selectedImage.userImage)} alt="Portrait 1" />
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="text-center mb-3">
                        <Icon icon="mdi:account-switch" style={{ fontSize: "20px", color: "#487FFF", marginRight: "8px" }} />
                        <h6 className="mb-0 fw-semibold" style={{ color: "#2d3748", fontSize: "15px" }}>
                          Portrait 2
                        </h6>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          minHeight: "320px",
                          maxHeight: "500px",
                          overflow: "hidden",
                          borderRadius: "12px",
                          backgroundColor: "#f8f9fa",
                          border: "2px solid #e9ecef",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "12px",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                        }}
                      >
                        <GenMediaModalImage url={getImageUrl(selectedImage.referenceImage)} alt="Portrait 2" />
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="text-center mb-3">
                        <Icon icon="mdi:movie-roll" style={{ fontSize: "20px", color: "#487FFF", marginRight: "8px" }} />
                        <h6 className="mb-0 fw-semibold" style={{ color: "#2d3748", fontSize: "15px" }}>
                          Generated video
                        </h6>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          minHeight: "320px",
                          maxHeight: "500px",
                          overflow: "hidden",
                          borderRadius: "12px",
                          backgroundColor: "#0f172a",
                          border: "2px solid #e9ecef",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "12px",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                        }}
                      >
                        <GenMediaModalVideo url={getImageUrl(selectedImage.generatedVideo)} title="Generated" />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="col-md-4">
                      <div className="text-center mb-3">
                        <Icon 
                          icon="mdi:account" 
                          style={{ 
                            fontSize: "20px", 
                            color: "#487FFF",
                            marginRight: "8px"
                          }} 
                        />
                        <h6 
                          className="mb-0 fw-semibold"
                          style={{ 
                            color: "#2d3748",
                            fontSize: "15px"
                          }}
                        >
                          User Image
                        </h6>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          minHeight: "400px",
                          maxHeight: "500px",
                          overflow: "hidden",
                          borderRadius: "12px",
                          backgroundColor: "#f8f9fa",
                          border: "2px solid #e9ecef",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "12px",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                          transition: "all 0.3s ease",
                          cursor: "pointer",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = "#487FFF";
                          e.currentTarget.style.boxShadow = "0 6px 20px rgba(72, 127, 255, 0.15)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = "#e9ecef";
                          e.currentTarget.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.08)";
                        }}
                      >
                        <GenMediaModalImage url={getImageUrl(selectedImage.userImage)} alt="User" />
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="text-center mb-3">
                        <Icon 
                          icon="mdi:image-multiple" 
                          style={{ 
                            fontSize: "20px", 
                            color: "#487FFF",
                            marginRight: "8px"
                          }} 
                        />
                        <h6 
                          className="mb-0 fw-semibold"
                          style={{ 
                            color: "#2d3748",
                            fontSize: "15px"
                          }}
                        >
                          Reference Image
                        </h6>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          minHeight: "400px",
                          maxHeight: "500px",
                          overflow: "hidden",
                          borderRadius: "12px",
                          backgroundColor: "#f8f9fa",
                          border: "2px solid #e9ecef",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "12px",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                          transition: "all 0.3s ease",
                          cursor: "pointer",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = "#487FFF";
                          e.currentTarget.style.boxShadow = "0 6px 20px rgba(72, 127, 255, 0.15)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = "#e9ecef";
                          e.currentTarget.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.08)";
                        }}
                      >
                        <GenMediaModalImage url={getImageUrl(selectedImage.referenceImage)} alt="Reference" />
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="text-center mb-3">
                        <Icon 
                          icon="mdi:auto-fix" 
                          style={{ 
                            fontSize: "20px", 
                            color: "#487FFF",
                            marginRight: "8px"
                          }} 
                        />
                        <h6 
                          className="mb-0 fw-semibold"
                          style={{ 
                            color: "#2d3748",
                            fontSize: "15px"
                          }}
                        >
                          Generated Image
                        </h6>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          minHeight: "400px",
                          maxHeight: "500px",
                          overflow: "hidden",
                          borderRadius: "12px",
                          backgroundColor: "#f8f9fa",
                          border: "2px solid #e9ecef",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "12px",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                          transition: "all 0.3s ease",
                          cursor: "pointer",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = "#487FFF";
                          e.currentTarget.style.boxShadow = "0 6px 20px rgba(72, 127, 255, 0.15)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = "#e9ecef";
                          e.currentTarget.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.08)";
                        }}
                      >
                        <GenMediaModalImage url={getImageUrl(selectedImage.generatedImage)} alt="Generated" />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Metadata Section */}
              <div 
                style={{
                  background: "linear-gradient(135deg, rgba(72, 127, 255, 0.05) 0%, rgba(108, 92, 231, 0.05) 100%)",
                  borderRadius: "12px",
                  padding: "20px",
                  border: "1px solid rgba(72, 127, 255, 0.1)",
                }}
              >
                <div className="row g-3">
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <Icon 
                        icon="mdi:identifier" 
                        style={{ fontSize: "18px", color: "#487FFF" }} 
                      />
                      <strong style={{ color: "#495057", fontSize: "14px" }}>Task ID:</strong>
                    </div>
                    <p 
                      className="mb-0"
                      style={{ 
                        color: "#6c757d",
                        fontSize: "15px",
                        fontWeight: "500",
                        marginLeft: "26px"
                      }}
                    >
                      {selectedImage.taskId || "N/A"}
                    </p>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <Icon 
                        icon="mdi:calendar-clock" 
                        style={{ fontSize: "18px", color: "#487FFF" }} 
                      />
                      <strong style={{ color: "#495057", fontSize: "14px" }}>Created At:</strong>
                    </div>
                    <p 
                      className="mb-0"
                      style={{ 
                        color: "#6c757d",
                        fontSize: "15px",
                        fontWeight: "500",
                        marginLeft: "26px"
                      }}
                    >
                      {moment(selectedImage.createdAt).format("DD MMM YYYY HH:mm")}
                    </p>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <Icon 
                        icon="mdi:check-circle" 
                        style={{ fontSize: "18px", color: "#487FFF" }} 
                      />
                      <strong style={{ color: "#495057", fontSize: "14px" }}>Status:</strong>
                    </div>
                    <div style={{ marginLeft: "26px" }}>
                      <span 
                        className="badge px-3 py-2"
                        style={{
                          background: selectedImage.status === "completed" 
                            ? "linear-gradient(135deg, #10b981 0%, #059669 100%)"
                            : selectedImage.status === "processing"
                            ? "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
                            : "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                          color: "#fff",
                          fontSize: "13px",
                          fontWeight: "600",
                          borderRadius: "8px",
                          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
                        }}
                      >
                        {selectedImage.status || "N/A"}
                      </span>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <Icon 
                        icon="mdi:star-circle" 
                        style={{ fontSize: "18px", color: "#487FFF" }} 
                      />
                      <strong style={{ color: "#495057", fontSize: "14px" }}>Credit Points:</strong>
                    </div>
                    <p 
                      className="mb-0"
                      style={{ 
                        color: "#6c757d",
                        fontSize: "15px",
                        fontWeight: "500",
                        marginLeft: "26px"
                      }}
                    >
                      {selectedImage.usedCreditPoints || 0}
                    </p>
                  </div>
                  {selectedImage.prompt?.trim() && (
                    <div className="col-12">
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <Icon icon="mdi:text-box-outline" style={{ fontSize: "18px", color: "#487FFF" }} />
                        <strong style={{ color: "#495057", fontSize: "14px" }}>Prompt:</strong>
                      </div>
                      <p
                        className="mb-0"
                        style={{
                          color: "#6c757d",
                          fontSize: "14px",
                          fontWeight: "500",
                          marginLeft: "26px",
                          whiteSpace: "pre-wrap",
                          wordBreak: "break-word",
                        }}
                      >
                        {selectedImage.prompt.trim()}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer 
          className="border-0"
          style={{
            background: "#f8f9fa",
            padding: "16px 28px",
            borderRadius: "0 0 12px 12px",
          }}
        >
          <button
            onClick={handleCloseModal}
            className="btn btn-primary px-4 py-2"
            style={{
              background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
              border: "none",
              borderRadius: "8px",
              fontWeight: "600",
              boxShadow: "0 4px 12px rgba(72, 127, 255, 0.3)",
              transition: "all 0.3s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 6px 16px rgba(72, 127, 255, 0.4)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 4px 12px rgba(72, 127, 255, 0.3)";
            }}
          >
            Close
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default GenMediaDashboard;

