"use client";

import { Icon } from "@iconify/react/dist/iconify.js";
import { useState, useEffect } from "react";
import { Modal } from "react-bootstrap";
import useAppList from "@/hook/useAppList";
import axiosInstance from "@/axiosInstance/axiosInstance";
import Swal from "sweetalert2";
import toast from "react-hot-toast";
import AddEditAppModel from "./AddEditAppModel";
import { useImageUrl, resolveAppIconSrc, appIconImgProps } from "@/lib/imageUtils";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/UserAuthContext";
import { formatAppTypeLabel } from "@/lib/groupAppsByType";

function formatCreatedDate(dateStr) {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

const ManageWorkspacesModal = ({ open, onClose }) => {
  const getImageUrl = useImageUrl();
  const { mutate } = useAppList();
  // Use role-filtered list from AppContext so subadmins only see apps the
  // main admin granted them. Admins still see everything.
  const { apps: visibleApps } = useApp();
  const { isAdmin } = useAuth() || {};
  const canManage = Boolean(isAdmin);
  const [addEditOpen, setAddEditOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);

  const apps = Array.isArray(visibleApps) ? visibleApps : [];

  const handleEdit = (app) => {
    setEditingApp(app);
    setAddEditOpen(true);
  };

  const handleAddNew = () => {
    setEditingApp(null);
    setAddEditOpen(true);
  };

  useEffect(() => {
    if (!addEditOpen) setEditingApp(null);
  }, [addEditOpen]);

  const handleDelete = async (app) => {
    const result = await Swal.fire({
      icon: "warning",
      title: "Delete workspace?",
      html: `Remove <strong>${app.name || app.packageName || "this app"}</strong>? This cannot be undone.`,
      confirmButtonText: "Delete",
      confirmButtonColor: "#dc3545",
      showCancelButton: true,
      cancelButtonText: "Cancel",
    });
    if (!result.isConfirmed) return;
    try {
      await axiosInstance.delete(`admin/app/delete/${app._id}`);
      toast.success("Workspace deleted");
      mutate();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  return (
    <>
      <style>{`
        .manage-workspaces-dialog {
          max-width: min(520px, calc(100vw - 16px)) !important;
          margin: 1rem auto !important;
        }
        @media (min-width: 576px) {
          .manage-workspaces-dialog {
            margin: 1.75rem auto !important;
          }
        }
      `}</style>
      <Modal
        show={open}
        onHide={onClose}
        centered
        size="lg"
        className="manage-workspaces-modal"
        dialogClassName="manage-workspaces-dialog"
        contentClassName="border-0 shadow-lg rounded-4 overflow-hidden"
      >
        <div
          className="d-flex align-items-center justify-content-between px-24 py-20 border-bottom"
          style={{
            background: "linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)",
            borderColor: "rgba(0,0,0,0.06) !important",
          }}
        >
          <h5 className="mb-0 fw-bold text-primary-light">Manage Workspaces</h5>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-link p-0 text-secondary hover-text-danger d-flex align-items-center justify-content-center rounded-circle"
            style={{ width: "36px", height: "36px" }}
            aria-label="Close"
          >
            <Icon icon="mdi:close" className="icon text-xl" />
          </button>
        </div>

        <Modal.Body className="p-24" style={{ maxHeight: "70vh", overflowY: "auto" }}>
          {canManage && (
            <div className="d-flex justify-content-end mb-3">
              <button
                type="button"
                onClick={handleAddNew}
                className="btn btn-primary btn-sm d-flex align-items-center gap-2 px-3 py-2 rounded-3"
                style={{
                  background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                  border: "none",
                  boxShadow: "0 4px 12px rgba(72, 127, 255, 0.35)",
                }}
              >
                <Icon icon="ic:baseline-plus" className="icon text-lg" />
                Create Workspace
              </button>
            </div>
          )}

          {apps.length === 0 ? (
            <div
              className="text-center py-5 rounded-4 border border-dashed"
              style={{
                borderColor: "rgba(0,0,0,0.12)",
                background: "rgba(0,0,0,0.02)",
              }}
            >
              <Icon
                icon="mdi:application-cog-outline"
                className="text-muted mb-2"
                style={{ fontSize: "48px" }}
              />
              <p className="text-muted mb-0">
                {canManage ? "No workspaces yet" : "No workspaces assigned to you"}
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={handleAddNew}
                  className="btn btn-primary btn-sm mt-3 rounded-3"
                >
                  Create your first workspace
                </button>
              )}
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {apps.map((app) => (
                <div
                  key={app._id}
                  className="d-flex align-items-center gap-4 p-4 rounded-4 border position-relative"
                  style={{
                    background: "#fff",
                    borderColor: "rgba(0,0,0,0.08)",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                    transition: "box-shadow 0.2s ease, border-color 0.2s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.08)";
                    e.currentTarget.style.borderColor = "rgba(72, 127, 255, 0.2)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.04)";
                    e.currentTarget.style.borderColor = "rgba(0,0,0,0.08)";
                  }}
                >
                  {app.image ? (
                    <img
                      src={resolveAppIconSrc(app.image, getImageUrl)}
                      alt=""
                      className="rounded-3 flex-shrink-0"
                      style={{ width: "56px", height: "56px", objectFit: "cover" }}
                      {...appIconImgProps}
                    />
                  ) : (
                    <div
                      className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0 text-white fw-bold"
                      style={{
                        width: "56px",
                        height: "56px",
                        fontSize: "20px",
                        background: "linear-gradient(135deg, #94a3b8 0%, #64748b 100%)",
                      }}
                    >
                      {(app.name || "A")[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-grow-1">
                    <div className="fw-semibold text-primary-light mb-1" style={{ fontSize: "1rem" }}>
                      {app.name || "—"}
                    </div>
                    <div className="text-muted small text-truncate mb-1" style={{ fontSize: "13px" }}>
                      {app.packageName || "—"}
                    </div>
                    {app.type && (
                      <div className="text-muted mb-1" style={{ fontSize: "12px" }}>
                        Type: {formatAppTypeLabel(app.type)}
                      </div>
                    )}
                    {app.createdAt && (
                      <div className="text-muted" style={{ fontSize: "12px" }}>
                        Created: {formatCreatedDate(app.createdAt)}
                      </div>
                    )}
                  </div>
                  {canManage && (
                    <div className="d-flex align-items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEdit(app)}
                        className="btn btn-link p-0 d-flex align-items-center justify-content-center rounded-3 text-primary"
                        style={{ width: "40px", height: "40px" }}
                        title="Edit"
                      >
                        <Icon icon="mdi:pencil" className="icon text-xl" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(app)}
                        className="btn btn-link p-0 d-flex align-items-center justify-content-center rounded-3 text-danger"
                        style={{ width: "40px", height: "40px" }}
                        title="Delete"
                      >
                        <Icon icon="mdi:delete-outline" className="icon text-xl" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Modal.Body>

        <div
          className="d-flex justify-content-end px-24 py-16 border-top"
          style={{ borderColor: "rgba(0,0,0,0.06)" }}
        >
          <button
            type="button"
            onClick={onClose}
            className="btn btn-primary rounded-3 px-4"
            style={{
              background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
              border: "none",
            }}
          >
            Close
          </button>
        </div>
      </Modal>

      <AddEditAppModel
        open={addEditOpen}
        setOpen={setAddEditOpen}
        rowData={editingApp || {}}
        setRowData={() => {}}
        isEdit={Boolean(editingApp?._id)}
        fetchData={mutate}
      />
    </>
  );
};

export default ManageWorkspacesModal;
