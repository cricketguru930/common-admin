"use client";
import axiosInstance from "@/axiosInstance/axiosInstance";
import React, { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import toast from "react-hot-toast";
import { Icon } from "@iconify/react";

const modalStyles = `
  @media (max-width: 576px) {
    .edit-daily-ad-limit-modal .modal-dialog {
      margin: 10px;
    }
    .edit-daily-ad-limit-modal .modal-content {
      border-radius: 12px;
    }
    .edit-daily-ad-limit-modal .modal-header {
      padding: 16px !important;
    }
    .edit-daily-ad-limit-modal .modal-body {
      padding: 20px !important;
    }
    .edit-daily-ad-limit-modal .modal-footer {
      padding: 16px !important;
      flex-direction: column;
    }
    .edit-daily-ad-limit-modal .modal-footer button {
      width: 100%;
      margin: 0;
    }
  }
`;

const EditDailyAdImageLimitModel = ({
  open,
  setOpen,
  maxDailyAdImageLimit,
  userId,
  userName,
  fetchData,
}) => {
  const [limitValue, setLimitValue] = useState("");
  const [isNoLimit, setIsNoLimit] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (maxDailyAdImageLimit === null || maxDailyAdImageLimit === undefined) {
      setIsNoLimit(true);
      setLimitValue("");
    } else {
      setIsNoLimit(false);
      setLimitValue(String(maxDailyAdImageLimit));
    }
  }, [open, maxDailyAdImageLimit]);

  const clear = () => {
    setOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!userId) {
      toast.error("User ID is missing.");
      return;
    }

    let payloadValue = null;
    if (!isNoLimit) {
      if (limitValue === "") {
        toast.error("Please enter max daily ad image limit");
        return;
      }
      const parsed = Number(limitValue);
      if (!Number.isInteger(parsed) || parsed < 0) {
        toast.error("Please enter a valid non-negative integer");
        return;
      }
      payloadValue = parsed;
    }

    setLoading(true);
    try {
      await axiosInstance.put(`admin/updateUser/${userId}`, {
        maxDailyAdImageLimit: payloadValue,
      });
      toast.success("Max daily ad image limit updated");
      if (fetchData) fetchData();
      clear();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to update max daily ad image limit");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{modalStyles}</style>
      <Modal
        show={open}
        centered
        size="md"
        onHide={clear}
        aria-labelledby="editMaxDailyAdImageLimitModalLabel"
        className="edit-daily-ad-limit-modal"
      >
        <Modal.Header
          closeButton
          className="border-0 pb-3"
          style={{
            background: "linear-gradient(120deg, rgba(72,127,255,0.15), rgba(35,213,143,0.15))",
            padding: "20px 24px",
          }}
        >
          <div className="d-flex align-items-center gap-3 flex-wrap w-100">
            <div
              className="flex-shrink-0 rounded-circle d-flex align-items-center justify-content-center"
              style={{
                width: "48px",
                height: "48px",
                background: "linear-gradient(135deg, #487fff, #23d58f)",
                boxShadow: "0 4px 12px rgba(72,127,255,0.3)",
              }}
            >
              <Icon icon="mdi:image-lock-outline" className="text-white" style={{ fontSize: "24px" }} />
            </div>
            <div className="flex-grow-1 min-w-0">
              <Modal.Title
                id="editMaxDailyAdImageLimitModalLabel"
                className="mb-1 fw-bold"
                style={{ fontSize: "20px", color: "#487fff", lineHeight: "1.2" }}
              >
                Edit Max Daily Ad Image Limit
              </Modal.Title>
              {userName && (
                <p className="mb-0 text-muted" style={{ fontSize: "13px", wordBreak: "break-word" }}>
                  User: {userName}
                </p>
              )}
            </div>
          </div>
        </Modal.Header>
        <Modal.Body className="bg-light" style={{ padding: "24px" }}>
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label htmlFor="maxDailyAdImageLimitInput" className="form-label fw-semibold text-primary-light mb-3 d-block" style={{ fontSize: "14px" }}>
                Max Daily Ad Image Limit
              </label>
              <div className="mb-3 form-check d-flex align-items-center gap-2">
                <input
                  id="noLimitCheck"
                  type="checkbox"
                  className="form-check-input"
                  checked={isNoLimit}
                  onChange={(e) => setIsNoLimit(e.target.checked)}
                />
                <label htmlFor="noLimitCheck" className="form-check-label fw-semibold">
                  No limit (set as null)
                </label>
              </div>
              <div className="position-relative">
                <div
                  className="position-absolute start-0 top-0 h-100 d-flex align-items-center justify-content-center"
                  style={{
                    background: "linear-gradient(135deg, #487fff, #23d58f)",
                    borderRadius: "8px 0 0 8px",
                    width: "48px",
                    zIndex: 1,
                  }}
                >
                  <Icon icon="mdi:image-lock-outline" className="text-white" style={{ fontSize: "20px" }} />
                </div>
                <input
                  id="maxDailyAdImageLimitInput"
                  type="number"
                  min="0"
                  step="1"
                  disabled={isNoLimit}
                  value={limitValue}
                  onChange={(e) => setLimitValue(e.target.value)}
                  className="form-control radius-8"
                  placeholder={isNoLimit ? "No limit" : "Enter max daily ad image limit"}
                  style={{
                    paddingLeft: "60px",
                    paddingRight: "16px",
                    fontSize: "16px",
                    height: "48px",
                    border: "1px solid #e0e0e0",
                    backgroundColor: isNoLimit ? "#f3f4f6" : "#fff",
                  }}
                />
              </div>
              <div className="mt-3 p-3 bg-white rounded-8 border" style={{ borderColor: "#e9ecef" }}>
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                  <span className="text-muted" style={{ fontSize: "13px" }}>
                    Current Max Daily Ad Limit:
                  </span>
                  <span className="fw-bold text-primary" style={{ fontSize: "16px" }}>
                    {maxDailyAdImageLimit === null || maxDailyAdImageLimit === undefined
                      ? "No limit"
                      : `${maxDailyAdImageLimit} images`}
                  </span>
                </div>
              </div>
            </div>
          </form>
        </Modal.Body>
        <Modal.Footer
          className="border-0 pt-0 d-flex align-items-center justify-content-end gap-2 flex-wrap"
          style={{ padding: "20px 24px", background: "#f8f9fa" }}
        >
          <button
            type="button"
            onClick={clear}
            className="btn btn-light btn-elevate"
            disabled={loading}
            style={{ minWidth: "100px", padding: "10px 20px" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="btn btn-primary btn-elevate d-flex align-items-center justify-content-center"
            disabled={loading}
            style={{
              background: "linear-gradient(135deg, #487fff, #23d58f)",
              border: "none",
              minWidth: "120px",
              padding: "10px 24px",
            }}
          >
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                <span>Updating...</span>
              </>
            ) : (
              <>
                <Icon icon="mdi:check" className="me-2" style={{ fontSize: "18px" }} />
                <span>Update</span>
              </>
            )}
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default EditDailyAdImageLimitModel;
