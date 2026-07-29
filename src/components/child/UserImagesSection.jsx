"use client";

import { useState, useEffect } from "react";
import { Icon } from "@iconify/react/dist/iconify.js";
import Pagination from "../common/Pagination";
import toast from "react-hot-toast";
import useUserImageList from "@/hook/useUserImageList";
import moment from "moment";
import { useImageUrl } from "@/lib/imageUtils";
import axiosInstance from "@/axiosInstance/axiosInstance";
import Swal from "sweetalert2";

const IMAGE_TYPES = [
  { key: "userImage", label: "User", icon: "mdi:account" },
  { key: "referenceImage", label: "Reference", icon: "mdi:image-multiple" },
  { key: "generatedImage", label: "Generated", icon: "mdi:auto-fix" },
];

const formatIST = (isoString) =>
  moment.utc(isoString).utcOffset("+05:30").format("DD MMM YYYY, hh:mm A");

/** Display credits charged for this creation (Ad = -1). */
function creditsDisplay(usedCreditPoints) {
  const n = Number(usedCreditPoints);
  if (!Number.isFinite(n)) return null;
  if (n === -1) return null;
  return n === 1 ? "1 credit" : `${n} credits`;
}

const UserImagesSection = ({
  userId,
  sectionTitle = "Image face swap",
  sectionIcon = "mdi:image-multiple-outline",
  /** When true, hide the section heading (e.g. parent shows Creation sub-tabs). */
  suppressTitleBar = false,
}) => {
  const getImageUrl = useImageUrl();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [hoveredCell, setHoveredCell] = useState(null);
  const [modalImage, setModalImage] = useState(null);
  const { data, isLoading, error, mutate } = useUserImageList(userId, currentPage, pageSize);
  const userImageList = data?.User_data || [];
  const totalCount = data?.state?.total || 0;

  useEffect(() => {
    if (error) toast.error("Failed to fetch user images");
  }, [error]);

  useEffect(() => {
    if (!modalImage) return;
    const onKeyDown = (e) => { if (e.key === "Escape") setModalImage(null); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [modalImage]);

  const handleDeleteImage = (imageData, e) => {
    e.stopPropagation();
    let isSoftDelete = true;
    const sourceLabel =
      imageData.mediaSourceLabel ||
      imageData.categoryName ||
      imageData.filterName ||
      "Custom face swap";
    Swal.fire({
      icon: "warning",
      title: "Delete Generated Media",
      html: `
        <div class="text-start">
          <p class="mb-3"><strong>Are you sure you want to delete this generated media?</strong></p>
          <div class="mb-3" style="max-height: 200px; overflow-y: auto; border: 1px solid #e9ecef; padding: 10px; border-radius: 8px;">
            <div style="width: 100%; aspect-ratio: 2/3; overflow: hidden; border-radius: 8px;">
              <img src="${getImageUrl(imageData.generatedImage)}" alt="${sourceLabel}" style="width: 100%; height: 100%; object-fit: cover;">
            </div>
            <p class="mt-2 mb-0"><strong>Category / source:</strong> ${sourceLabel}</p>
            <p class="mb-0"><strong>Date (IST):</strong> ${formatIST(imageData.createdAt)}</p>
          </div>
          <div class="form-check mb-2">
            <input class="form-check-input" type="checkbox" id="permanentDeleteGenMedia" style="cursor: pointer;">
            <label class="form-check-label" for="permanentDeleteGenMedia" style="cursor: pointer;"><strong>Permanent Delete</strong></label>
          </div>
          <p id="deleteHelperGenMedia" class="text-success mb-0" style="font-size: 13px;">✓ Soft delete - can be restored later</p>
        </div>
      `,
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
      showCancelButton: true,
      confirmButtonColor: "#f1416c",
      cancelButtonColor: "#6c757d",
      showLoaderOnConfirm: true,
      didOpen: () => {
        const cb = document.getElementById("permanentDeleteGenMedia");
        const h = document.getElementById("deleteHelperGenMedia");
        if (cb && h) cb.addEventListener("change", (e) => {
          isSoftDelete = !e.target.checked;
          h.textContent = e.target.checked ? "⚠️ This will permanently delete from database" : "✓ Soft delete - can be restored later";
          h.className = e.target.checked ? "text-danger mb-0" : "text-success mb-0";
        });
      },
      preConfirm: () => ({ isSoftDelete }),
      allowOutsideClick: () => !Swal.isLoading(),
    }).then(async (result) => {
      if (result.isConfirmed && result.value) {
        try {
          await axiosInstance.delete(`admin/deleteGenMedia/${imageData._id}`, { data: { isSoftDelete: result.value.isSoftDelete } });
          toast.success(`Generated media ${result.value.isSoftDelete ? "soft deleted" : "permanently deleted"} successfully`);
          mutate();
        } catch (err) {
          toast.error(err?.response?.data?.message || "Delete failed");
        }
      }
    });
  };

  const openImageModal = (url, label) => {
    if (url) setModalImage({ url: getImageUrl(url), label });
  };

  return (
    <div
      className={`user-images-section${suppressTitleBar ? "" : " mb-4 pb-4 border-bottom border-light"}`}
    >
      {!suppressTitleBar && (
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
          <h6 className="mb-0 fw-semibold d-flex align-items-center gap-2" style={{ color: "#1F2937", fontSize: "1.0625rem" }}>
            <span className="d-inline-flex align-items-center justify-content-center rounded-2" style={{ width: 36, height: 36, background: "linear-gradient(135deg, rgba(72, 127, 255, 0.12) 0%, rgba(139, 92, 246, 0.1) 100%)" }}>
              <Icon icon={sectionIcon} style={{ fontSize: "20px", color: "#487FFF" }} />
            </span>
            {sectionTitle}
          </h6>
          {!isLoading && userImageList.length > 0 && (
            <span className="small text-muted">
              {totalCount} item{totalCount !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="mt-2 mb-0 text-muted small">Loading images…</p>
        </div>
      ) : userImageList.length === 0 ? (
        <div className="text-center py-5 rounded-3" style={{ background: "#F9FAFB", border: "1px dashed #E5E7EB" }}>
          <div className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 72, height: 72, background: "#fff", border: "1px solid #E5E7EB" }}>
            <Icon icon="mdi:image-off-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
          </div>
          <p className="mb-0 text-muted fw-medium">No images yet</p>
          <p className="mb-0 small text-muted mt-1">Generated images will appear here.</p>
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          {userImageList.map((imageData) => {
            const sourceLabel =
              imageData.mediaSourceLabel ||
              imageData.categoryName ||
              imageData.filterName ||
              "Custom face swap";
            const isCustomFaceSwap = sourceLabel === "Custom face swap";
            const isAd = Number(imageData.usedCreditPoints) === -1;
            return (
              <div
                key={imageData._id}
                className="rounded-3 overflow-hidden position-relative"
                style={{
                  background: "#fff",
                  boxShadow: "0 4px 14px rgba(72, 127, 255, 0.08), 0 2px 6px rgba(0,0,0,0.04)",
                  border: "1px solid rgba(72, 127, 255, 0.2)",
                  borderLeft: "4px solid #8B5CF6",
                }}
              >
                {/* Top detail row — first image side */}
                <div
                  className="d-flex flex-wrap align-items-center justify-content-between gap-2 px-3 py-2"
                  style={{
                    background: "linear-gradient(90deg, rgba(139, 92, 246, 0.08) 0%, rgba(72, 127, 255, 0.06) 40%, rgba(236, 72, 153, 0.04) 100%)",
                    borderBottom: "1px solid rgba(139, 92, 246, 0.2)",
                  }}
                >
                  <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1 min-w-0">
                    <span
                      className="d-inline-flex align-items-center gap-1 rounded-pill px-2 py-1 text-truncate"
                      style={{
                        background: isCustomFaceSwap
                          ? "linear-gradient(135deg, rgba(245, 158, 11, 0.22) 0%, rgba(234, 88, 12, 0.14) 100%)"
                          : "linear-gradient(135deg, rgba(72, 127, 255, 0.18) 0%, rgba(59, 130, 246, 0.15) 100%)",
                        color: isCustomFaceSwap ? "#9A3412" : "#1D4ED8",
                        fontWeight: 600,
                        fontSize: "0.75rem",
                        border: isCustomFaceSwap
                          ? "1px solid rgba(245, 158, 11, 0.45)"
                          : "1px solid rgba(72, 127, 255, 0.35)",
                        maxWidth: "220px",
                      }}
                      title={isCustomFaceSwap ? "Custom reference (not from app category)" : "Category or filter from catalog"}
                    >
                      <Icon
                        icon={isCustomFaceSwap ? "mdi:face-man-profile" : "mdi:shape-outline"}
                        style={{ fontSize: "12px", flexShrink: 0 }}
                      />
                      <span className="text-truncate">{sourceLabel}</span>
                    </span>
                    <span
                      className="d-inline-flex align-items-center gap-1 small"
                      style={{ color: "#5B21B6", fontWeight: 500, fontSize: "0.8125rem" }}
                      title={formatIST(imageData.createdAt)}
                    >
                      <Icon icon="mdi:clock-outline" style={{ fontSize: "14px", color: "#8B5CF6" }} />
                      {formatIST(imageData.createdAt)}
                    </span>
                    {creditsDisplay(imageData.usedCreditPoints) && (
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
                        {creditsDisplay(imageData.usedCreditPoints)}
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
                    <button
                      type="button"
                      onClick={(e) => handleDeleteImage(imageData, e)}
                      className="btn btn-sm rounded-2 border-0 d-inline-flex align-items-center justify-content-center"
                      style={{
                        width: 36,
                        height: 36,
                        background: "linear-gradient(135deg, rgba(239, 68, 68, 0.15) 0%, rgba(220, 38, 38, 0.12) 100%)",
                        color: "#B91C1C",
                        border: "1px solid rgba(239, 68, 68, 0.35)",
                      }}
                      title="Delete"
                    >
                      <Icon icon="mingcute:delete-2-line" style={{ fontSize: "18px" }} />
                    </button>
                  </div>
                </div>

                {/* Three images row */}
                <div className="row g-0">
                  {IMAGE_TYPES.map(({ key, label, icon }) => {
                    const src = imageData[key];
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
                          onClick={() => src && openImageModal(src, label)}
                          role={src ? "button" : undefined}
                          tabIndex={src ? 0 : undefined}
                          onKeyDown={(e) => { if (src && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openImageModal(src, label); } }}
                          onMouseEnter={() => src && setHoveredCell(`${imageData._id}-${key}`)}
                          onMouseLeave={() => setHoveredCell(null)}
                        >
                          {src ? (
                            <>
                              <img
                                src={getImageUrl(src)}
                                alt={label}
                                className="w-100 h-100 object-fit-contain"
                                style={{
                                  transition: "transform 0.25s ease",
                                  transform: hoveredCell === `${imageData._id}-${key}` ? "scale(1.05)" : "scale(1)",
                                }}
                              />
                              <div
                                className="position-absolute bottom-0 end-0 m-2 rounded-2 d-flex align-items-center justify-content-center border-0"
                                style={{
                                  width: 34,
                                  height: 34,
                                  background: "rgba(139, 92, 246, 0.8)",
                                  color: "#fff",
                                  opacity: hoveredCell === `${imageData._id}-${key}` ? 1 : 0,
                                  transition: "opacity 0.2s",
                                  boxShadow: "0 2px 8px rgba(139, 92, 246, 0.4)",
                                }}
                                title="View full size"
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

      {!isLoading && userImageList.length > 0 && (
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-3 mt-4 pt-3" style={{ borderTop: "1px solid #E5E7EB" }}>
          <span className="small text-muted">
            Showing {((currentPage - 1) * pageSize) + 1}–{Math.min(currentPage * pageSize, totalCount)} of {totalCount}
          </span>
          <div className="d-flex align-items-center gap-2">
            <span className="text-muted small">Per page</span>
            <select
              className="form-select form-select-sm"
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
              style={{ width: 80, borderRadius: "10px", border: "1px solid #E5E7EB" }}
            >
              <option value={6}>6</option>
              <option value={12}>12</option>
              <option value={24}>24</option>
            </select>
            <Pagination currentPage={currentPage} totalCount={totalCount} pageSize={pageSize} onPageChange={setCurrentPage} />
          </div>
        </div>
      )}

      {/* Image view modal — click image to open, no redirect */}
      {modalImage && (
        <div
          className="position-fixed top-0 start-0 end-0 bottom-0 d-flex align-items-center justify-content-center p-3"
          style={{ zIndex: 1060, background: "rgba(0,0,0,0.85)" }}
          onClick={() => setModalImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="View image"
        >
          <div
            className="position-relative rounded-3 overflow-hidden shadow-lg d-flex flex-column"
            style={{ maxWidth: "90vw", maxHeight: "90vh", background: "#1a1a1a" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="d-flex align-items-center justify-content-between px-3 py-2 flex-shrink-0"
              style={{ borderBottom: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)" }}
            >
              <span className="fw-semibold text-white" style={{ fontSize: "0.9375rem" }}>
                {modalImage.label}
              </span>
              <button
                type="button"
                onClick={() => setModalImage(null)}
                className="btn btn-link p-0 border-0 d-flex align-items-center justify-content-center rounded-2"
                style={{ width: 36, height: 36, color: "#fff", opacity: 0.9 }}
                aria-label="Close"
              >
                <Icon icon="mdi:close" style={{ fontSize: "24px" }} />
              </button>
            </div>
            <div
              className="d-flex align-items-center justify-content-center overflow-auto p-3"
              style={{ minHeight: 200, maxHeight: "calc(90vh - 52px)" }}
            >
              <img
                src={modalImage.url}
                alt={modalImage.label}
                className="object-fit-contain"
                style={{ maxWidth: "100%", maxHeight: "75vh", width: "auto", height: "auto" }}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserImagesSection;
