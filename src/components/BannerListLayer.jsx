"use client";

import { useState, useEffect, useMemo } from "react";
import { Icon } from "@iconify/react/dist/iconify.js";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import useSWR from "swr";
import moment from "moment";
import { getBanners, deleteBanner, updateBanner } from "@/services/bannerApi";
import { getImageUrl } from "@/lib/imageUtils";
import BannerModal from "./model/BannerModal";

const BannerListLayer = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);

  const { data: banners = [], error, isLoading, mutate } = useSWR("banners", getBanners, {
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
  });

  const sortedBanners = useMemo(() => {
    return [...banners].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [banners]);

  useEffect(() => {
    if (error) {
      toast.error("Failed to load banners");
    }
  }, [error]);

  const handleAdd = () => {
    setEditingBanner(null);
    setModalOpen(true);
  };

  const handleEdit = (banner) => {
    setEditingBanner(banner);
    setModalOpen(true);
  };

  const handleDelete = async (banner) => {
    const title = banner.title || "Untitled Banner";
    const { value } = await Swal.fire({
      icon: "warning",
      title: "Delete Banner?",
      html: `Are you sure you want to delete <strong>"${title}"</strong>?<br/><span class="text-muted small">This action cannot be undone.</span>`,
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!value) return;

    try {
      await deleteBanner(banner._id);
      toast.success("Banner deleted successfully");
      mutate();
    } catch (err) {
      console.error("Error deleting banner:", err);
      toast.error(err?.response?.data?.message || "Failed to delete banner");
    }
  };

  const handleSuccess = () => {
    mutate();
  };

  const handleToggleEnable = async (banner) => {
    const nextEnabled = !(banner?.isEnable ?? true);
    const title = banner.title || "Untitled Banner";

    const { value } = await Swal.fire({
      icon: "question",
      title: `${nextEnabled ? "Enable" : "Disable"} Banner?`,
      html: `Are you sure you want to ${nextEnabled ? "show" : "hide"} <strong>"${title}"</strong> for users?`,
      showCancelButton: true,
      confirmButtonColor: nextEnabled ? "#10b981" : "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: `Yes, ${nextEnabled ? "enable" : "disable"}`,
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!value) return;

    try {
      await updateBanner(banner._id, { isEnable: nextEnabled });
      toast.success(`Banner ${nextEnabled ? "enabled" : "disabled"} successfully`);
      mutate();
    } catch (err) {
      console.error("Error updating banner:", err);
      toast.error(err?.response?.data?.message || "Failed to update banner");
    }
  };

  return (
    <>
      <div className="card radius-12 border-0 shadow-sm mb-4">
        <div
          className="card-header border-bottom bg-base px-24 px-sm-16"
          style={{
            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.05) 0%, rgba(108, 92, 231, 0.05) 100%)",
            borderBottom: "1px solid rgba(72, 127, 255, 0.1)",
            paddingTop: "8px",
            paddingBottom: "8px",
          }}
        >
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
            <div className="d-flex align-items-center gap-3">
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon icon="mdi:image-area" style={{ fontSize: "24px", color: "#fff" }} />
              </div>
              <div>
                <h5 className="mb-0 fw-bold" style={{ color: "#1F2937", fontSize: "20px" }}>
                  Banner Management
                </h5>
                <p className="mb-0 text-muted" style={{ fontSize: "13px" }}>
                  Create and manage app banners
                </p>
              </div>
            </div>
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                onClick={handleAdd}
                className="btn btn-primary d-flex align-items-center gap-2"
                style={{
                  borderRadius: "10px",
                  padding: "10px 20px",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                  border: "none",
                  boxShadow: "0 4px 12px rgba(72, 127, 255, 0.35)",
                }}
              >
                <Icon icon="mdi:plus-circle" style={{ fontSize: "18px" }} />
                Add Banner
              </button>
              <div
                className="d-flex align-items-center gap-2 px-3 py-2 radius-8"
                style={{
                  background: "rgba(72, 127, 255, 0.1)",
                  border: "1px solid rgba(72, 127, 255, 0.2)",
                }}
              >
                <Icon icon="mdi:image-multiple" style={{ fontSize: "20px", color: "#487FFF" }} />
                <span className="fw-bold" style={{ color: "#487FFF", fontSize: "16px" }}>
                  {sortedBanners.length}
                </span>
                <span className="text-muted" style={{ fontSize: "13px" }}>Total Banners</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card radius-12 border-0 shadow-sm">
        <div className="card-body p-0">
          {isLoading ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "400px" }}>
              <div className="text-center">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-3 text-muted">Loading banners...</p>
              </div>
            </div>
          ) : error ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "400px" }}>
              <div className="text-center">
                <Icon icon="mdi:alert-circle" style={{ fontSize: "48px", color: "#EF4444" }} />
                <p className="mt-3 text-danger">Failed to load banners</p>
              </div>
            </div>
          ) : sortedBanners.length === 0 ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "400px" }}>
              <div className="text-center">
                <div
                  className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3"
                  style={{ width: 72, height: 72, background: "#F3F4F6" }}
                >
                  <Icon icon="mdi:image-off-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
                </div>
                <p className="mb-0 text-muted fw-medium">No banners found</p>
                <p className="mb-0 small text-muted mt-1">Create your first banner to get started.</p>
                <button
                  type="button"
                  onClick={handleAdd}
                  className="btn btn-primary mt-3 d-inline-flex align-items-center gap-2"
                  style={{
                    borderRadius: "10px",
                    padding: "10px 20px",
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                    border: "none",
                  }}
                >
                  <Icon icon="mdi:plus-circle" style={{ fontSize: "18px" }} />
                  Add Banner
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 p-lg-5">
              <div className="row g-4">
                {sortedBanners.map((banner) => {
                  const isEnabled = banner.isEnable !== false;
                  return (
                  <div key={banner._id} className="col-12 col-sm-6 col-lg-4">
                    <div
                      className="card border-0 h-100 overflow-hidden"
                      style={{
                        borderRadius: "16px",
                        background: "#fff",
                        boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
                        transition: "all 0.3s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = "translateY(-4px)";
                        e.currentTarget.style.boxShadow = "0 8px 24px rgba(72, 127, 255, 0.2)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = "translateY(0)";
                        e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.08)";
                      }}
                    >
                      {banner.imageUrl ? (
                        <div style={{ height: "160px", background: "#F3F4F6", overflow: "hidden" }}>
                          <img
                            src={getImageUrl(banner.imageUrl)}
                            alt={banner.title || "Banner"}
                            className="w-100 h-100 object-fit-cover"
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                        </div>
                      ) : (
                        <div
                          className="d-flex align-items-center justify-content-center"
                          style={{ height: "160px", background: "#F3F4F6" }}
                        >
                          <Icon icon="mdi:image-outline" style={{ fontSize: "48px", color: "#D1D5DB" }} />
                        </div>
                      )}

                      <div className="card-body p-4">
                        <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
                          <h6 className="fw-bold mb-0" style={{ color: "#1F2937", fontSize: "0.9375rem" }}>
                            {banner.title || "Untitled Banner"}
                          </h6>
                          <div className="d-flex align-items-center gap-2 flex-shrink-0">
                            <div
                              role="button"
                              tabIndex={0}
                              title={isEnabled ? "Enabled for users" : "Disabled for users"}
                              onClick={() => handleToggleEnable(banner)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  handleToggleEnable(banner);
                                }
                              }}
                              style={{ cursor: "pointer" }}
                            >
                              <span
                                style={{
                                  width: "28px",
                                  height: "16px",
                                  borderRadius: "999px",
                                  backgroundColor: isEnabled ? "#23d58f" : "#6a6a6a",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  padding: "2px",
                                  transition: "all 0.2s ease",
                                }}
                              >
                                <span
                                  style={{
                                    width: "12px",
                                    height: "12px",
                                    borderRadius: "50%",
                                    backgroundColor: "#ffffff",
                                    transform: isEnabled ? "translateX(12px)" : "translateX(0)",
                                    transition: "transform 0.2s ease",
                                  }}
                                />
                              </span>
                            </div>
                            <span
                              className="badge rounded-pill"
                              style={{
                                background: "rgba(72, 127, 255, 0.12)",
                                color: "#487FFF",
                                fontSize: "0.7rem",
                                fontWeight: 600,
                              }}
                            >
                              #{banner.order ?? 0}
                            </span>
                          </div>
                        </div>

                        {banner.subtitle && (
                          <p className="small text-muted mb-3" style={{ lineHeight: 1.4 }}>
                            {banner.subtitle}
                          </p>
                        )}

                        <div className="mb-3">
                          {banner.playStoreUrl && (
                            <div className="d-flex align-items-center justify-content-between mb-2">
                              <span className="small text-muted">Play Store:</span>
                              <a
                                href={banner.playStoreUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="small text-primary text-truncate ms-2"
                                style={{ maxWidth: "60%" }}
                              >
                                View link
                              </a>
                            </div>
                          )}
                          <div className="d-flex align-items-center justify-content-between">
                            <span className="small text-muted">Created:</span>
                            <span className="small fw-medium" style={{ color: "#6B7280" }}>
                              {moment(banner.createdAt).format("DD MMM YYYY")}
                            </span>
                          </div>
                        </div>

                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(banner)}
                            className="btn btn-sm flex-grow-1 d-flex align-items-center justify-content-center gap-1"
                            style={{
                              borderRadius: "8px",
                              padding: "8px 12px",
                              fontSize: "0.8125rem",
                              fontWeight: 600,
                              background: "rgba(72, 127, 255, 0.1)",
                              border: "1px solid rgba(72, 127, 255, 0.2)",
                              color: "#487FFF",
                            }}
                          >
                            <Icon icon="mdi:pencil" style={{ fontSize: "16px" }} />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(banner)}
                            className="btn btn-sm d-flex align-items-center justify-content-center"
                            style={{
                              borderRadius: "8px",
                              padding: "8px 12px",
                              fontSize: "0.8125rem",
                              fontWeight: 600,
                              background: "rgba(239, 68, 68, 0.1)",
                              border: "1px solid rgba(239, 68, 68, 0.2)",
                              color: "#ef4444",
                            }}
                          >
                            <Icon icon="mdi:delete-outline" style={{ fontSize: "16px" }} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <BannerModal
        open={modalOpen}
        setOpen={setModalOpen}
        banner={editingBanner}
        onSuccess={handleSuccess}
      />
    </>
  );
};

export default BannerListLayer;
