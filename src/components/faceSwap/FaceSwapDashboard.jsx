"use client";

import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Icon } from "@iconify/react";
import { useFaceSwapData } from "@/hook/useFaceSwapData";
import { useFaceSwapFilters } from "@/hook/useFaceSwapFilters";
import FaceSwapFilters from "./FaceSwapFilters";
import moment from "moment";
import { Modal } from "react-bootstrap";
import { handleBrokenImage } from "@/helper/handleBrokenImage";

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

const IMAGE_TYPES = [
  { key: "userImage", label: "User", icon: "mdi:account" },
  { key: "referenceImage", label: "Reference", icon: "mdi:image-multiple" },
  { key: "generatedImage", label: "Generated", icon: "mdi:auto-fix" },
];

const formatIST = (isoString) =>
  moment.utc(isoString).utcOffset("+05:30").format("DD MMM YYYY, hh:mm A");

/** Match Gen Media list: chunk size for infinite scroll */
const PAGE_CHUNK = 24;

const FaceSwapDashboard = () => {
  const sentinelRef = useRef(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_CHUNK);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState(null);
  const [customDateRange, setCustomDateRange] = useState(null); // Now stores number of days (e.g., 20)
  const [sortOrder, setSortOrder] = useState("desc");
  const [uniqueOnly, setUniqueOnly] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [hoveredCell, setHoveredCell] = useState(null);

  // Fetch data using React Query
  const { isLoading, error } = useFaceSwapData();

  // Apply filters using custom hook
  const { filteredData, totalCount, uniqueUserImagesCount } =
    useFaceSwapFilters({
      searchQuery,
      dateFilter,
      customDateRange,
      sortOrder,
      uniqueOnly,
    });

  // Visible window over filtered results (infinite scroll, same UX as Gen Media list)
  const paginatedData = useMemo(
    () => filteredData.slice(0, visibleCount),
    [filteredData, visibleCount]
  );

  const hasMore = !isLoading && visibleCount < filteredData.length;

  const loadMore = useCallback(() => {
    setVisibleCount((c) => Math.min(c + PAGE_CHUNK, filteredData.length));
  }, [filteredData.length]);

  // Reset window when filters change
  useEffect(() => {
    setVisibleCount(PAGE_CHUNK);
  }, [searchQuery, dateFilter, customDateRange, sortOrder, uniqueOnly]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || isLoading) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore();
      },
      { rootMargin: "200px", threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, isLoading, loadMore]);

  const handleImageClick = (item) => {
    setSelectedImage(item);
  };

  const handleCloseModal = () => {
    setSelectedImage(null);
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
      <FaceSwapFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        dateFilter={dateFilter}
        onDateFilterChange={setDateFilter}
        customDateRange={customDateRange}
        onCustomDateRangeChange={setCustomDateRange}
        sortOrder={sortOrder}
        onSortOrderChange={setSortOrder}
        uniqueOnly={uniqueOnly}
        onUniqueOnlyChange={setUniqueOnly}
        totalCount={totalCount}
        uniqueUserImagesCount={uniqueUserImagesCount}
      />

      {/* Main Content — same UI as user page Generated media */}
      <div className="card radius-12">
        <div className="card-body p-24">
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
            <h6 className="mb-0 fw-semibold d-flex align-items-center gap-2" style={{ color: "#1F2937", fontSize: "1.0625rem" }}>
              <span className="d-inline-flex align-items-center justify-content-center rounded-2" style={{ width: 36, height: 36, background: "linear-gradient(135deg, rgba(72, 127, 255, 0.12) 0%, rgba(139, 92, 246, 0.1) 100%)" }}>
                <Icon icon="mdi:image-multiple-outline" style={{ fontSize: "20px", color: "#487FFF" }} />
              </span>
              Generated media
            </h6>
            {!isLoading && paginatedData.length > 0 && (
              <span className="small text-muted">
                {totalCount} item{totalCount !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          {isLoading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status" />
              <p className="mt-2 mb-0 text-muted small">Loading images…</p>
            </div>
          ) : paginatedData.length === 0 ? (
            <div className="text-center py-5 rounded-3" style={{ background: "#F9FAFB", border: "1px dashed #E5E7EB" }}>
              <div className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 72, height: 72, background: "#fff", border: "1px solid #E5E7EB" }}>
                <Icon icon="mdi:image-off-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
              </div>
              <p className="mb-0 text-muted fw-medium">No images found</p>
              <p className="mb-0 small text-muted mt-1">Generated images will appear here.</p>
            </div>
          ) : (
            <div className="d-flex flex-column gap-4">
              {paginatedData.map((item) => {
                const isAd = Number(item.usedCreditPoints) === -1;
                return (
                  <div
                    key={item._id || item.taskId}
                    className="rounded-3 overflow-hidden position-relative"
                    style={{
                      background: "#fff",
                      boxShadow: "0 4px 14px rgba(72, 127, 255, 0.08), 0 2px 6px rgba(0,0,0,0.04)",
                      border: "1px solid rgba(72, 127, 255, 0.2)",
                      borderLeft: "4px solid #8B5CF6",
                    }}
                  >
                    <div
                      className="d-flex flex-wrap align-items-center justify-content-between gap-2 px-3 py-2"
                      style={{
                        background: "linear-gradient(90deg, rgba(139, 92, 246, 0.08) 0%, rgba(72, 127, 255, 0.06) 40%, rgba(236, 72, 153, 0.04) 100%)",
                        borderBottom: "1px solid rgba(139, 92, 246, 0.2)",
                      }}
                    >
                      <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1 min-w-0">
                        {(() => {
                          const sourceLabel =
                            item.mediaSourceLabel ||
                            item.categoryName ||
                            item.filterName ||
                            "Custom face swap";
                          const isCustom = sourceLabel === "Custom face swap";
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
                              title={item.taskId ? `Task: ${item.taskId}` : undefined}
                            >
                              <Icon
                                icon={isCustom ? "mdi:face-man-profile" : "mdi:shape-outline"}
                                style={{ fontSize: "12px", flexShrink: 0 }}
                              />
                              <span className="text-truncate">{sourceLabel}</span>
                            </span>
                          );
                        })()}
                        <span
                          className="d-inline-flex align-items-center gap-1 small"
                          style={{ color: "#5B21B6", fontWeight: 500, fontSize: "0.8125rem" }}
                          title={formatIST(item.createdAt)}
                        >
                          <Icon icon="mdi:clock-outline" style={{ fontSize: "14px", color: "#8B5CF6" }} />
                          {formatIST(item.createdAt)}
                        </span>
                        {item.status === "completed" && (
                          <span
                            className="d-inline-flex align-items-center gap-1 rounded-pill px-2 py-1"
                            style={{
                              background: "rgba(16, 185, 129, 0.12)",
                              color: "#047857",
                              fontWeight: 600,
                              fontSize: "0.75rem",
                              border: "1px solid rgba(16, 185, 129, 0.3)",
                            }}
                          >
                            Completed
                          </span>
                        )}
                      </div>
                      <div className="d-flex align-items-center gap-2 flex-shrink-0">
                        {isAd && (
                          <span
                            className="d-inline-flex align-items-center gap-1 rounded-pill px-2 py-1"
                            style={{
                              background: "linear-gradient(135deg, rgba(245, 158, 11, 0.25) 0%, rgba(234, 88, 12, 0.2) 100%)",
                              color: "#C2410C",
                              fontWeight: 700,
                              fontSize: "0.75rem",
                              border: "1px solid rgba(245, 158, 11, 0.5)",
                            }}
                            title="Generated using Ad"
                          >
                            <Icon icon="mdi:television" style={{ fontSize: "14px" }} />
                            Ad
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="row g-0">
                      {IMAGE_TYPES.map(({ key, label, icon }) => {
                        const src = item[key];
                        return (
                          <div
                            key={key}
                            className="col-12 col-md-4 d-flex flex-column"
                            style={{
                              borderRight: key !== "generatedImage" ? "1px solid rgba(139, 92, 246, 0.15)" : undefined,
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
                              onKeyDown={(e) => { if (src && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); handleImageClick(item); } }}
                              onMouseEnter={() => src && setHoveredCell(`${item._id || item.taskId}-${key}`)}
                              onMouseLeave={() => setHoveredCell(null)}
                            >
                              {src ? (
                                <>
                                  <img
                                    src={src}
                                    alt={label}
                                    className="w-100 h-100 object-fit-contain"
                                    style={{
                                      transition: "transform 0.25s ease",
                                      transform: hoveredCell === `${item._id || item.taskId}-${key}` ? "scale(1.05)" : "scale(1)",
                                    }}
                                    onError={handleBrokenImage}
                                  />
                                  <div
                                    className="position-absolute bottom-0 end-0 m-2 rounded-2 d-flex align-items-center justify-content-center border-0"
                                    style={{
                                      width: 34,
                                      height: 34,
                                      background: "rgba(139, 92, 246, 0.8)",
                                      color: "#fff",
                                      opacity: hoveredCell === `${item._id || item.taskId}-${key}` ? 1 : 0,
                                      transition: "opacity 0.2s",
                                      boxShadow: "0 2px 8px rgba(139, 92, 246, 0.4)",
                                    }}
                                    title="View details"
                                  >
                                    <Icon icon="mdi:magnify-plus-outline" style={{ fontSize: "16px" }} />
                                  </div>
                                </>
                              ) : (
                                <span className="small text-muted">No image</span>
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
                <span className="small text-muted">
                  {totalCount > 0
                    ? `Showing ${paginatedData.length} of ${totalCount} items · scroll for more`
                    : `${paginatedData.length} item${paginatedData.length !== 1 ? "s" : ""}`}
                </span>
                {!hasMore && paginatedData.length > 0 && totalCount > 0 && (
                  <span className="badge bg-light text-dark border px-3 py-2">All caught up</span>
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
        size="lg"
        className="image-details-modal"
      >
        <Modal.Header closeButton className="border-0">
          <Modal.Title>Image Details</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedImage && (
            <div className="row g-4">
              <div className="col-md-4">
                <h6 className="mb-2">User Image</h6>
                <div
                  style={{ height: "200px" }}
                  className="border radius-12 overflow-hidden"
                >
                  <img
                    src={selectedImage.userImage}
                    alt="User"
                    className="w-100 h-100 object-fit-cover"
                    onError={handleBrokenImage}
                  />
                </div>
              </div>
              <div className="col-md-4">
                <h6 className="mb-2">Reference Image</h6>
                <div
                  style={{ height: "200px" }}
                  className="border radius-12 overflow-hidden"
                >
                  <img
                    src={selectedImage.referenceImage}
                    alt="Reference"
                    className="w-100 h-100 object-fit-cover"
                    onError={handleBrokenImage}
                  />
                </div>
              </div>
              <div className="col-md-4">
                <h6 className="mb-2">Generated Image</h6>
                <div
                  style={{ height: "200px" }}
                  className="border radius-12 overflow-hidden"
                >
                  <img
                    src={selectedImage.generatedImage}
                    alt="Generated"
                    className="w-100 h-100 object-fit-cover"
                    onError={handleBrokenImage}
                  />
                </div>
              </div>
              <div className="col-12">
                <div className="row g-2">
                  <div className="col-md-6">
                    <strong>Task ID:</strong> {selectedImage.taskId}
                  </div>
                  <div className="col-md-6">
                    <strong>Status:</strong>{" "}
                    <span className="badge bg-success">
                      {selectedImage.status}
                    </span>
                  </div>
                  <div className="col-md-6">
                    <strong>Created At:</strong>{" "}
                    {moment(selectedImage.createdAt).format(
                      "DD MMM YYYY HH:mm"
                    )}
                  </div>
                  <div className="col-md-6">
                    <strong>Credit Points:</strong>{" "}
                    {selectedImage.usedCreditPoints}
                  </div>
                </div>
              </div>
            </div>
          )}
        </Modal.Body>
      </Modal>
    </>
  );
};

export default FaceSwapDashboard;

