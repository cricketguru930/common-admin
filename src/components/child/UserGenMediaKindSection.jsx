"use client";

import { useState, useEffect } from "react";
import useSWR from "swr";
import { Icon } from "@iconify/react/dist/iconify.js";
import moment from "moment";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import { useImageUrl } from "@/lib/imageUtils";
import { fetchGenMediaPaginated } from "@/services/genMediaApi";
import axiosInstance from "@/axiosInstance/axiosInstance";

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

const formatIST = (isoString) =>
  moment.utc(isoString).utcOffset("+05:30").format("DD MMM YYYY, hh:mm A");

function creditsDisplay(usedCreditPoints) {
  const n = Number(usedCreditPoints);
  if (!Number.isFinite(n)) return null;
  if (n === -1) return null;
  return n === 1 ? "1 credit" : `${n} credits`;
}

const fetcher = async ([_, userId, kind, packageName, limit]) => {
  const res = await fetchGenMediaPaginated({
    userId,
    kind,
    packageName: packageName?.trim() || undefined,
    page: 1,
    limit,
    sort: { createdAt: -1 },
  });
  const data = res?.data ?? res;
  return {
    items: data?.genMedia_data ?? [],
    total: data?.pagination?.total ?? 0,
  };
};

/**
 * Video face swap or AI Kissing rows for a single user (admin user profile).
 */
const UserGenMediaKindSection = ({
  userId,
  packageName,
  kind,
  title,
  icon,
  emptyHint,
  suppressTitleBar = false,
}) => {
  const getImageUrl = useImageUrl();
  const [pageSizeMultiplier, setPageSizeMultiplier] = useState(1);
  const pageSize = 12;
  const fetchLimit = Math.min(100, pageSize * pageSizeMultiplier);
  const columns = kind === "video" ? VIDEO_COLUMNS : KISSING_COLUMNS;

  const swrKey = userId
    ? ["user-genmedia-kind", userId, kind, packageName || "", fetchLimit]
    : null;
  const { data, error, isLoading, mutate } = useSWR(swrKey, fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 30_000,
  });

  useEffect(() => {
    if (error) toast.error(`Failed to load ${title}`);
  }, [error, title]);

  useEffect(() => {
    setPageSizeMultiplier(1);
  }, [userId, kind, packageName]);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const hasMore = items.length < total && fetchLimit < 100;

  const deleteEndpoint =
    kind === "video" ? (id) => `admin/deleteVideoFaceSwap/${id}` : (id) => `admin/deleteAiKissingVideo/${id}`;

  const handleDelete = (item, e) => {
    e.stopPropagation();
    let isSoftDelete = true;
    const kindLabel = kind === "video" ? "this video face swap" : "this kissing job";
    const previewUrl = getImageUrl(item.userImage || item.referenceImage || "");

    const previewBlock = previewUrl
      ? `<div style="width: 100%; aspect-ratio: 2/3; overflow: hidden; border-radius: 8px;">
              <img src="${previewUrl}" alt="" style="width: 100%; height: 100%; object-fit: cover;">
            </div>`
      : `<p class="text-muted small mb-0">No preview image.</p>`;

    Swal.fire({
      icon: "warning",
      title: "Delete from admin",
      html: `
        <div class="text-start">
          <p class="mb-3"><strong>Delete ${kindLabel}?</strong></p>
          <div class="mb-3" style="max-height: 200px; overflow-y: auto; border: 1px solid #e9ecef; padding: 10px; border-radius: 8px;">
            ${previewBlock}
            <p class="mt-2 mb-0"><strong>Task ID:</strong> ${item.taskId || "N/A"}</p>
            <p class="mb-0"><strong>Date:</strong> ${moment(item.createdAt).format("DD MMM YYYY")}</p>
          </div>
          <div class="form-check mb-2">
            <input class="form-check-input" type="checkbox" id="permDelUserGen" style="cursor: pointer;">
            <label class="form-check-label" for="permDelUserGen" style="cursor: pointer;"><strong>Permanent Delete</strong></label>
          </div>
          <p id="delHelpUserGen" class="text-success mb-0 small">✓ Soft delete — can be restored later</p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "Delete",
      confirmButtonColor: "#f1416c",
      cancelButtonColor: "#6c757d",
      showLoaderOnConfirm: true,
      didOpen: () => {
        const cb = document.getElementById("permDelUserGen");
        const h = document.getElementById("delHelpUserGen");
        if (cb && h)
          cb.addEventListener("change", (ev) => {
            isSoftDelete = !ev.target.checked;
            h.textContent = ev.target.checked
              ? "⚠️ Permanent delete from database"
              : "✓ Soft delete — can be restored later";
            h.className = ev.target.checked ? "text-danger mb-0 small" : "text-success mb-0 small";
          });
      },
      preConfirm: () => ({ isSoftDelete }),
    }).then(async (result) => {
      if (result.isConfirmed && result.value) {
        try {
          await axiosInstance.delete(deleteEndpoint(item._id), {
            data: { isSoftDelete: result.value.isSoftDelete },
          });
          toast.success(result.value.isSoftDelete ? "Soft deleted" : "Permanently deleted");
          mutate();
        } catch (err) {
          toast.error(err?.response?.data?.message || "Delete failed");
        }
      }
    });
  };

  return (
    <section className={`user-genmedia-kind-section${suppressTitleBar ? "" : " mb-4 pb-4 border-bottom border-light"}`}>
      {!suppressTitleBar && (
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
          <h6
            className="mb-0 fw-semibold d-flex align-items-center gap-2"
            style={{ color: "#1F2937", fontSize: "1.0625rem" }}
          >
            <span
              className="d-inline-flex align-items-center justify-content-center rounded-2"
              style={{
                width: 36,
                height: 36,
                background: "linear-gradient(135deg, rgba(72, 127, 255, 0.12) 0%, rgba(139, 92, 246, 0.1) 100%)",
              }}
            >
              <Icon icon={icon} style={{ fontSize: "20px", color: "#487FFF" }} />
            </span>
            {title}
          </h6>
          {!isLoading && items.length > 0 && (
            <span className="small text-muted">
              {total} item{total !== 1 ? "s" : ""}
              {packageName ? ` · ${packageName}` : ""}
            </span>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-4">
          <div className="spinner-border spinner-border-sm text-primary" role="status" />
          <p className="mt-2 mb-0 text-muted small">Loading…</p>
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-4 rounded-3" style={{ background: "#F9FAFB", border: "1px dashed #E5E7EB" }}>
          <Icon
            icon={kind === "video" ? "mdi:video-off-outline" : "mdi:heart-outline"}
            style={{ fontSize: "32px", color: "#9CA3AF" }}
            className="mb-2"
          />
          <p className="mb-0 text-muted fw-medium small">{emptyHint}</p>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {items.map((item) => {
            const sourceLabel = item.mediaSourceLabel || item.categoryName || item.filterName || "—";
            const isAd = Number(item.usedCreditPoints) === -1;
            return (
              <div
                key={item._id}
                className="rounded-3 overflow-hidden position-relative"
                style={{
                  background: "#fff",
                  boxShadow: "0 4px 14px rgba(72, 127, 255, 0.08), 0 2px 6px rgba(0,0,0,0.04)",
                  border: "1px solid rgba(72, 127, 255, 0.2)",
                  borderLeft: kind === "video" ? "4px solid #0EA5E9" : "4px solid #EC4899",
                }}
              >
                <div
                  className="d-flex flex-wrap align-items-center justify-content-between gap-2 px-3 py-2"
                  style={{
                    background:
                      "linear-gradient(90deg, rgba(139, 92, 246, 0.08) 0%, rgba(72, 127, 255, 0.06) 40%, rgba(236, 72, 153, 0.04) 100%)",
                    borderBottom: "1px solid rgba(139, 92, 246, 0.2)",
                  }}
                >
                  <div className="d-flex flex-wrap align-items-center gap-2 min-w-0">
                    <span
                      className="d-inline-flex align-items-center gap-1 rounded-pill px-2 py-1 text-truncate small fw-semibold"
                      style={{
                        background: "linear-gradient(135deg, rgba(72, 127, 255, 0.18) 0%, rgba(59, 130, 246, 0.15) 100%)",
                        color: "#1D4ED8",
                        maxWidth: 220,
                        fontSize: "0.75rem",
                        border: "1px solid rgba(72, 127, 255, 0.35)",
                      }}
                    >
                      <Icon icon="mdi:shape-outline" style={{ fontSize: "12px", flexShrink: 0 }} />
                      <span className="text-truncate">{sourceLabel}</span>
                    </span>
                    <span
                      className="d-inline-flex align-items-center gap-1 small"
                      style={{ color: "#5B21B6", fontWeight: 500, fontSize: "0.8125rem" }}
                    >
                      <Icon icon="mdi:clock-outline" style={{ fontSize: "14px", color: "#8B5CF6" }} />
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
                  <div className="d-flex align-items-center gap-2">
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
                      >
                        <Icon icon="mdi:television" style={{ fontSize: "14px" }} />
                        Ad
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleDelete(item, e)}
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

                <div className="row g-0">
                  {columns.map(({ key, label, icon: colIcon, media }, colIdx) => {
                    const src = item[key];
                    const resolvedUrl = src ? getImageUrl(src) : "";
                    return (
                      <div
                        key={key}
                        className="col-12 col-md-4 d-flex flex-column"
                        style={{
                          borderRight: colIdx < columns.length - 1 ? "1px solid rgba(139, 92, 246, 0.15)" : undefined,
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
                          <Icon icon={colIcon} style={{ fontSize: "16px", color: "#7C3AED" }} />
                          <span className="fw-semibold" style={{ fontSize: "0.8125rem", color: "#5B21B6" }}>
                            {label}
                          </span>
                        </div>
                        <div
                          className="d-flex align-items-center justify-content-center overflow-hidden flex-shrink-0"
                          style={{
                            width: "100%",
                            height: 200,
                            background: "linear-gradient(180deg, #FAFAFA 0%, #F5F3FF 100%)",
                          }}
                        >
                          {src ? (
                            media === "video" ? (
                              <video
                                src={resolvedUrl}
                                controls
                                muted
                                playsInline
                                preload="metadata"
                                className="w-100 h-100"
                                style={{ objectFit: "contain", maxHeight: 200 }}
                              />
                            ) : (
                              <img
                                src={resolvedUrl}
                                alt={label}
                                className="w-100 h-100 object-fit-contain"
                                style={{ maxHeight: 200 }}
                              />
                            )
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

      {!isLoading && items.length > 0 && hasMore && (
        <div className="text-center mt-3">
          <button
            type="button"
            className="btn btn-sm btn-light border"
            style={{ borderRadius: 10 }}
            onClick={() => setPageSizeMultiplier((m) => m + 1)}
          >
            Load more
          </button>
        </div>
      )}

      {!isLoading && items.length > 0 && total > items.length && (
        <p className="small text-muted text-center mt-2 mb-0">
          Showing {items.length} of {total}
          {fetchLimit >= 100 && total > 100 ? " (most recent 100). Browse all in Gen Media." : ""}
        </p>
      )}
    </section>
  );
};

export default UserGenMediaKindSection;
