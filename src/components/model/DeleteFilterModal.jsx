"use client";
import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import { Icon } from "@iconify/react";
import toast from "react-hot-toast";
import { useImageUrl } from "@/lib/imageUtils";
import {
  resolveFilterVideoSrc,
  playVideoOnHover,
  pauseVideoOnHoverLeave,
} from "@/lib/filterMediaUtils";

const DeleteFilterModal = ({ open, setOpen, filter, onConfirm, loading = false }) => {
  const [isSoftDelete, setIsSoftDelete] = useState(true);
  const getImageUrl = useImageUrl();
  const videoSrc = filter ? resolveFilterVideoSrc(filter, getImageUrl) : "";

  const handleDelete = () => {
    if (onConfirm) {
      onConfirm(isSoftDelete);
    }
  };

  const handleCancel = () => {
    setOpen(false);
    setIsSoftDelete(true); // Reset to default
  };

  return (
    <Modal
      show={open}
      onHide={handleCancel}
      centered
      size="md"
      className="delete-filter-modal"
    >
      <Modal.Header
        closeButton
        className="border-0 pb-0"
        style={{
          background: "linear-gradient(135deg, rgba(241,65,108,0.15) 0%, rgba(255,87,34,0.15) 100%)",
          padding: "24px 28px",
          borderRadius: "16px 16px 0 0",
        }}
      >
        <div className="w-100">
          <div className="d-flex align-items-center gap-3">
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "16px",
                background: "linear-gradient(135deg, #f1416c, #ff5722)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 4px 12px rgba(241,65,108,0.3)",
              }}
            >
              <Icon
                icon="mdi:delete-alert"
                className="text-white"
                style={{ fontSize: "28px" }}
              />
            </div>
            <div className="flex-grow-1">
              <h4 className="mb-0 fw-bold" style={{ color: "#2d3748", fontSize: "24px" }}>
                Delete Filter
              </h4>
              <p className="mb-0 text-muted" style={{ fontSize: "14px", marginTop: "4px" }}>
                This action cannot be undone
              </p>
            </div>
          </div>
        </div>
      </Modal.Header>
      <Modal.Body style={{ padding: "28px" }}>
        {/* Filter Info */}
        {filter && (
          <div
            className="mb-4 p-4 border-0 rounded-4"
            style={{
              background: "linear-gradient(135deg, #fff5f5 0%, #ffe5e5 100%)",
              border: "1px solid rgba(241,65,108,0.1)",
            }}
          >
            <div className="d-flex align-items-center gap-3">
              {(videoSrc || filter.image) && (
                <div
                  style={{
                    width: "80px",
                    height: "80px",
                    borderRadius: "12px",
                    overflow: "hidden",
                    border: "2px solid rgba(241,65,108,0.2)",
                    flexShrink: 0,
                  }}
                >
                  {videoSrc ? (
                    <video
                      src={videoSrc}
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      onMouseEnter={playVideoOnHover}
                      onMouseLeave={pauseVideoOnHoverLeave}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <img
                      src={filter.image}
                      alt={filter.name || "Filter"}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  )}
                </div>
              )}
              <div className="flex-grow-1">
                <h6 className="mb-1 fw-bold text-dark">
                  {filter.name || "Unnamed Filter"}
                </h6>
                {filter.badgeName && (
                  <span
                    className="badge px-3 py-2 rounded-2 text-white fw-semibold"
                    style={{
                      backgroundColor: filter.badgeColor || "#487FFF",
                      fontSize: "12px",
                    }}
                  >
                    {filter.badgeName}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Warning Message */}
        <div
          className="mb-4 p-3 border-0 rounded-3"
          style={{
            background: "linear-gradient(135deg, #fff8e1 0%, #fff3c4 100%)",
            border: "1px solid rgba(255,193,7,0.3)",
          }}
        >
          <div className="d-flex align-items-start gap-2">
            <Icon
              icon="mdi:alert-circle"
              className="text-warning"
              style={{ fontSize: "24px", flexShrink: 0, marginTop: "2px" }}
            />
            <div>
              <p className="mb-0 fw-semibold text-dark" style={{ fontSize: "14px" }}>
                Are you sure you want to delete this filter?
              </p>
              <p className="mb-0 text-muted mt-1" style={{ fontSize: "13px" }}>
                {isSoftDelete
                  ? "The filter will be soft deleted and can be restored later."
                  : "This will permanently delete the filter from the database and Cloudinary. This action cannot be undone."}
              </p>
            </div>
          </div>
        </div>

        {/* Delete Type Selection */}
        <div
          className="p-4 border-0 rounded-4"
          style={{
            background: "linear-gradient(135deg, #ffffff 0%, #f8f9ff 100%)",
            border: "1px solid rgba(72,127,255,0.1)",
          }}
        >
          <div className="d-flex align-items-center justify-content-between">
            <div className="d-flex align-items-center gap-3">
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: isSoftDelete
                    ? "linear-gradient(135deg, #23d58f, #10b981)"
                    : "linear-gradient(135deg, #f1416c, #ff5722)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.3s ease",
                }}
              >
                <Icon
                  icon={isSoftDelete ? "mdi:shield-check" : "mdi:delete-forever"}
                  className="text-white"
                  style={{ fontSize: "24px" }}
                />
              </div>
              <div>
                <label className="form-label fw-bold mb-1 text-dark" style={{ fontSize: "14px" }}>
                  {isSoftDelete ? "Soft Delete" : "Permanent Delete"}
                </label>
                <p className="mb-0 text-muted" style={{ fontSize: "12px" }}>
                  {isSoftDelete
                    ? "Can be restored later"
                    : "Cannot be recovered"}
                </p>
              </div>
            </div>
            <div className="form-check form-switch form-switch-lg">
              <input
                className="form-check-input"
                type="checkbox"
                role="switch"
                id="permanentDelete"
                checked={!isSoftDelete}
                onChange={(e) => setIsSoftDelete(!e.target.checked)}
                style={{
                  width: "56px",
                  height: "32px",
                  cursor: "pointer",
                }}
              />
            </div>
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer className="border-0 pt-0" style={{ padding: "20px 28px", background: "#f8f9fa" }}>
        <button
          type="button"
          onClick={handleCancel}
          className="btn border-0 rounded-3 px-4 py-2 fw-semibold"
          disabled={loading}
          style={{
            background: "#ffffff",
            color: "#6c757d",
            minWidth: "120px",
            transition: "all 0.2s ease",
          }}
          onMouseEnter={(e) => {
            if (!loading) {
              e.currentTarget.style.background = "#f8f9fa";
              e.currentTarget.style.transform = "translateY(-2px)";
            }
          }}
          onMouseLeave={(e) => {
            if (!loading) {
              e.currentTarget.style.background = "#ffffff";
              e.currentTarget.style.transform = "translateY(0)";
            }
          }}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleDelete}
          className="btn border-0 rounded-3 px-4 py-2 fw-semibold text-white"
          disabled={loading}
          style={{
            background: loading
              ? "#9ca3af"
              : "linear-gradient(135deg, #f1416c, #ff5722)",
            minWidth: "120px",
            transition: "all 0.2s ease",
            boxShadow: loading ? "none" : "0 4px 12px rgba(241,65,108,0.3)",
          }}
          onMouseEnter={(e) => {
            if (!loading) {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 6px 16px rgba(241,65,108,0.4)";
            }
          }}
          onMouseLeave={(e) => {
            if (!loading) {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 4px 12px rgba(241,65,108,0.3)";
            }
          }}
        >
          {loading ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
              Deleting...
            </>
          ) : (
            <>
              <Icon icon="mdi:delete" className="me-2" style={{ fontSize: "18px" }} />
              Delete Filter
            </>
          )}
        </button>
      </Modal.Footer>
    </Modal>
  );
};

export default DeleteFilterModal;

