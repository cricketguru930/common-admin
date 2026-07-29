"use client";

import axiosInstance from "@/axiosInstance/axiosInstance";
import React, { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import toast from "react-hot-toast";
import { Icon } from "@iconify/react";

const EditUserNameModel = ({ open, setOpen, name, userId, userEmail, fetchData }) => {
  const [newName, setNewName] = useState(name ?? "");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) setNewName(name ?? "");
  }, [open, name]);

  const clear = () => {
    setOpen(false);
    setNewName(name ?? "");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!userId) {
      toast.error("User ID is missing.");
      return;
    }

    const trimmed = String(newName ?? "").trim();
    setLoading(true);
    try {
      await axiosInstance.put(`admin/updateUser/${userId}`, { name: trimmed || null });
      toast.success(trimmed ? "Username updated" : "Username cleared");
      if (fetchData) fetchData();
      clear();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to update username");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal show={open} centered size="md" onHide={clear} aria-labelledby="editUserNameModalLabel">
      <Modal.Header
        closeButton
        className="border-0 pb-3"
        style={{
          background: "linear-gradient(120deg, rgba(99,102,241,0.15), rgba(139,92,246,0.12))",
          padding: "20px 24px",
        }}
      >
        <div className="d-flex align-items-center gap-3 w-100">
          <div
            className="flex-shrink-0 rounded-circle d-flex align-items-center justify-content-center"
            style={{
              width: 48,
              height: 48,
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
            }}
          >
            <Icon icon="mdi:account-edit" className="text-white" style={{ fontSize: 24 }} />
          </div>
          <div className="min-w-0">
            <Modal.Title id="editUserNameModalLabel" className="mb-1 fw-bold" style={{ fontSize: 20, color: "#6366f1" }}>
              Edit username
            </Modal.Title>
            {userEmail && (
              <p className="mb-0 text-muted small text-truncate">{userEmail}</p>
            )}
          </div>
        </div>
      </Modal.Header>
      <Modal.Body className="bg-light" style={{ padding: 24 }}>
        <form onSubmit={handleSubmit}>
          <label htmlFor="userDisplayName" className="form-label fw-semibold mb-2">
            Username
          </label>
          <input
            id="userDisplayName"
            type="text"
            className="form-control radius-8"
            placeholder="Enter a display name for this user"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={120}
            autoFocus
            style={{ height: 48 }}
          />
          <p className="small text-muted mt-2 mb-0">
            Shown on the activity page next to each event. Leave empty to hide.
          </p>
        </form>
      </Modal.Body>
      <Modal.Footer className="border-0 bg-light gap-2">
        <button type="button" className="btn btn-light" onClick={clear} disabled={loading}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleSubmit}
          disabled={loading}
          style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", border: "none" }}
        >
          {loading ? "Saving…" : "Save"}
        </button>
      </Modal.Footer>
    </Modal>
  );
};

export default EditUserNameModel;
