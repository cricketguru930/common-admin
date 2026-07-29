"use client";

import { useState, useEffect } from "react";
import { Icon } from "@iconify/react/dist/iconify.js";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import useSWR from "swr";
import { getBadges, deleteBadge } from "@/services/badgeApi";
import BadgeModal from "./model/BadgeModal";
import moment from "moment";

const BadgeListLayer = () => {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBadge, setEditingBadge] = useState(null);

  const { data: badges = [], error, isLoading, mutate } = useSWR("badges", getBadges, {
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
  });

  useEffect(() => {
    if (error) {
      toast.error("Failed to load badges");
    }
  }, [error]);

  const handleAdd = () => {
    setEditingBadge(null);
    setModalOpen(true);
  };

  const handleEdit = (badge) => {
    setEditingBadge(badge);
    setModalOpen(true);
  };

  const handleDelete = async (badge) => {
    const { value } = await Swal.fire({
      icon: "warning",
      title: "Delete Badge?",
      html: `Are you sure you want to delete the badge <strong>"${badge.name}"</strong>?<br/><span class="text-muted small">This action cannot be undone.</span>`,
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!value) return;

    try {
      await deleteBadge(badge._id);
      toast.success("Badge deleted successfully");
      mutate();
    } catch (error) {
      console.error("Error deleting badge:", error);
      toast.error(error?.response?.data?.message || "Failed to delete badge");
    }
  };

  const handleSuccess = () => {
    mutate();
  };

  return (
    <>
      {/* Header Card */}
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
                <Icon icon="mdi:badge-account" style={{ fontSize: "24px", color: "#fff" }} />
              </div>
              <div>
                <h5 className="mb-0 fw-bold" style={{ color: "#1F2937", fontSize: "20px" }}>
                  Badge Management
                </h5>
                <p className="mb-0 text-muted" style={{ fontSize: "13px" }}>
                  Create and manage badges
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
                Add Badge
              </button>
              <div
                className="d-flex align-items-center gap-2 px-3 py-2 radius-8"
                style={{
                  background: "rgba(72, 127, 255, 0.1)",
                  border: "1px solid rgba(72, 127, 255, 0.2)",
                }}
              >
                <Icon icon="mdi:badge-account" style={{ fontSize: "20px", color: "#487FFF" }} />
                <span className="fw-bold" style={{ color: "#487FFF", fontSize: "16px" }}>
                  {badges.length}
                </span>
                <span className="text-muted" style={{ fontSize: "13px" }}>Total Badges</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Badges Grid Card */}
      <div className="card radius-12 border-0 shadow-sm">
        <div className="card-body p-0">
          {isLoading ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "400px" }}>
              <div className="text-center">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-3 text-muted">Loading badges...</p>
              </div>
            </div>
          ) : error ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "400px" }}>
              <div className="text-center">
                <Icon icon="mdi:alert-circle" style={{ fontSize: "48px", color: "#EF4444" }} />
                <p className="mt-3 text-danger">Failed to load badges</p>
              </div>
            </div>
          ) : badges.length === 0 ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "400px" }}>
              <div className="text-center">
                <div
                  className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3"
                  style={{ width: 72, height: 72, background: "#F3F4F6" }}
                >
                  <Icon icon="mdi:badge-off-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
                </div>
                <p className="mb-0 text-muted fw-medium">No badges found</p>
                <p className="mb-0 small text-muted mt-1">Create your first badge to get started.</p>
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
                  Add Badge
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 p-lg-5">
              <div className="row g-4">
                {badges.map((badge) => (
                  <div key={badge._id} className="col-12 col-sm-6 col-md-4 col-lg-3">
                    <div
                      className="card border-0 h-100"
                      style={{
                        borderRadius: "16px",
                        background: "#fff",
                        boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
                        transition: "all 0.3s ease",
                        border: `2px solid ${badge.color}30`,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = "translateY(-4px)";
                        e.currentTarget.style.boxShadow = `0 8px 24px ${badge.color}40`;
                        e.currentTarget.style.borderColor = `${badge.color}60`;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = "translateY(0)";
                        e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.08)";
                        e.currentTarget.style.borderColor = `${badge.color}30`;
                      }}
                    >
                      <div className="card-body p-4">
                        {/* Badge Preview */}
                        <div className="text-center mb-3">
                          <div
                            className="d-inline-flex align-items-center gap-2 px-4 py-2 rounded-pill"
                            style={{
                              background: `${badge.color}15`,
                              border: `2px solid ${badge.color}`,
                              boxShadow: `0 2px 8px ${badge.color}30`,
                            }}
                          >
                            <div
                              style={{
                                width: "24px",
                                height: "24px",
                                borderRadius: "6px",
                                background: badge.color,
                                border: "2px solid #fff",
                                boxShadow: "0 2px 4px rgba(0,0,0,0.15)",
                              }}
                            />
                            <span className="fw-bold" style={{ color: badge.color, fontSize: "0.9375rem" }}>
                              {badge.name}
                            </span>
                          </div>
                        </div>

                        {/* Badge Info */}
                        <div className="mb-3">
                          <div className="d-flex align-items-center justify-content-between mb-2">
                            <span className="small text-muted">Color:</span>
                            <div className="d-flex align-items-center gap-2">
                              <div
                                style={{
                                  width: "24px",
                                  height: "24px",
                                  borderRadius: "6px",
                                  background: badge.color,
                                  border: "2px solid #E5E7EB",
                                  boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
                                }}
                              />
                              <span className="small fw-semibold" style={{ fontFamily: "monospace", color: "#374151" }}>
                                {badge.color}
                              </span>
                            </div>
                          </div>
                          <div className="d-flex align-items-center justify-content-between mb-2">
                            <span className="small text-muted">Status:</span>
                            <span
                              className="badge rounded-pill"
                              style={{
                                background: badge.isActive ? "rgba(16, 185, 129, 0.12)" : "rgba(239, 68, 68, 0.12)",
                                color: badge.isActive ? "#047857" : "#b91c1c",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                              }}
                            >
                              {badge.isActive ? "Active" : "Inactive"}
                            </span>
                          </div>
                          <div className="d-flex align-items-center justify-content-between">
                            <span className="small text-muted">Created:</span>
                            <span className="small fw-medium" style={{ color: "#6B7280" }}>
                              {moment(badge.createdAt).format("DD MMM YYYY")}
                            </span>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(badge)}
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
                            onClick={() => handleDelete(badge)}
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
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Badge Modal */}
      <BadgeModal
        open={modalOpen}
        setOpen={setModalOpen}
        badge={editingBadge}
        onSuccess={handleSuccess}
      />
    </>
  );
};

export default BadgeListLayer;
