"use client";
import axiosInstance from "@/axiosInstance/axiosInstance";
import React, { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import toast from "react-hot-toast";
import { Icon } from "@iconify/react";

// Add responsive styles
const modalStyles = `
  @media (max-width: 576px) {
    .edit-credit-points-modal .modal-dialog {
      margin: 10px;
    }
    .edit-credit-points-modal .modal-content {
      border-radius: 12px;
    }
    .edit-credit-points-modal .modal-header {
      padding: 16px !important;
    }
    .edit-credit-points-modal .modal-body {
      padding: 20px !important;
    }
    .edit-credit-points-modal .modal-footer {
      padding: 16px !important;
      flex-direction: column;
    }
    .edit-credit-points-modal .modal-footer button {
      width: 100%;
      margin: 0;
    }
  }
`;

const EditCreditPointsModel = ({ open, setOpen, creditPoints, userId, userName, fetchData, appId, appName }) => {
  const [newCreditPoints, setNewCreditPoints] = useState(creditPoints);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const value = e.target.value;
    if (value === "" || /^\d+$/.test(value)) {
      setNewCreditPoints(value);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (newCreditPoints === "" || newCreditPoints == null) {
      toast.error("Please enter credit points");
      return;
    }

    const points = parseInt(newCreditPoints, 10);
    if (isNaN(points) || points < 0) {
      toast.error("Please enter a valid number");
      return;
    }

    if (appId) {
      // App mode: appId is set, no userId needed
    } else if (!userId) {
      toast.error("User ID is missing. Please login again.");
      return;
    }

    setLoading(true);
    try {
      if (appId) {
        await axiosInstance.put(`admin/app/update/${appId}`, { creditPoints: points });
        toast.success("Default signup credits updated for this app");
      } else {
        await axiosInstance.put(`admin/updateUser/${userId}`, { creditPoints: points });
        toast.success("Credit points updated successfully");
      }
      if (fetchData) fetchData();
      clear();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to update credit points");
    } finally {
      setLoading(false);
    }
  };

  const clear = () => {
    setOpen(false);
    setNewCreditPoints(creditPoints || 0);
  };

  useEffect(() => {
    if (open && creditPoints !== undefined) {
      setNewCreditPoints(creditPoints);
    }
  }, [open, creditPoints]);

  return (
    <>
      <style>{modalStyles}</style>
      <Modal
        show={open}
        centered
        size="md"
        onHide={clear}
        aria-labelledby="editCreditPointsModalLabel"
        className="edit-credit-points-modal"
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
              <Icon icon="solar:wallet-bold" className="text-white" style={{ fontSize: "24px" }} />
            </div>
            <div className="flex-grow-1 min-w-0">
              <Modal.Title 
                id="editCreditPointsModalLabel" 
                className="mb-1 fw-bold" 
                style={{ fontSize: "20px", color: "#487fff", lineHeight: "1.2" }}
              >
                {appId ? "Edit default signup credits" : "Edit Credit Points"}
              </Modal.Title>
              {appName && (
                <p className="mb-0 text-muted" style={{ fontSize: "13px", wordBreak: "break-word" }}>
                  App: {appName}
                </p>
              )}
              {!appId && userName && (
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
              <label
                htmlFor="newCreditPoints"
                className="form-label fw-semibold text-primary-light mb-3 d-block"
                style={{ fontSize: "14px" }}
              >
                Credit Points
              </label>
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
                  <Icon icon="solar:wallet-bold" className="text-white" style={{ fontSize: "20px" }} />
                </div>
                <input
                  type="number"
                  className="form-control radius-8"
                  id="newCreditPoints"
                  name="newCreditPoints"
                  placeholder="Enter credit points"
                  onChange={handleChange}
                  value={newCreditPoints}
                  min="0"
                  step="1"
                  style={{
                    paddingLeft: "60px",
                    paddingRight: "16px",
                    fontSize: "16px",
                    height: "48px",
                    border: "1px solid #e0e0e0",
                    backgroundColor: "#fff",
                  }}
                  autoFocus
                />
              </div>
              <div className="mt-3 p-3 bg-white rounded-8 border" style={{ borderColor: "#e9ecef" }}>
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                  <span className="text-muted" style={{ fontSize: "13px" }}>
                    {appId ? "Current default (new user signup):" : "Current Credit Points:"}
                  </span>
                  <span className="fw-bold text-primary" style={{ fontSize: "16px" }}>
                    {creditPoints ?? 0} points
                  </span>
                </div>
              </div>
            </div>
          </form>
        </Modal.Body>
        <Modal.Footer 
          className="border-0 pt-0 d-flex align-items-center justify-content-end gap-2 flex-wrap" 
          style={{ 
            padding: "20px 24px", 
            background: "#f8f9fa" 
          }}
        >
          <button
            type="button"
            onClick={clear}
            className="btn btn-light btn-elevate"
            disabled={loading}
            style={{
              minWidth: "100px",
              padding: "10px 20px",
            }}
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

export default EditCreditPointsModel;
