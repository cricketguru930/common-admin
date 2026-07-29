"use client";

import React, { useState, useMemo } from "react";
import { Icon } from "@iconify/react";
import { Modal } from "react-bootstrap";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import useSWR from "swr";
import { getNotificationTemplates, deleteNotificationTemplate } from "@/services/notificationTemplateApi";
import NotificationTemplateModal from "./model/NotificationTemplateModal";
import { useImageUrl } from "@/lib/imageUtils";
import moment from "moment";

const NotificationTemplateListLayer = () => {
  const [activeTab, setActiveTab] = useState("all");
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [deleteMode, setDeleteMode] = useState(false);
  const [selectedTemplates, setSelectedTemplates] = useState(new Set());
  const getImageUrl = useImageUrl();

  const { data: templates = [], error, isLoading, mutate } = useSWR(
    "notification-templates",
    getNotificationTemplates,
    {
      revalidateOnFocus: false,
    }
  );

  // Group templates by category
  const groupedTemplates = useMemo(() => {
    const grouped = { all: [] };
    
    templates.forEach((template) => {
      grouped.all.push(template);
      const category = template.category || "uncategorized";
      if (!grouped[category]) {
        grouped[category] = [];
      }
      grouped[category].push(template);
    });

    return grouped;
  }, [templates]);

  // Get categories list
  const categories = useMemo(() => {
    const cats = ["all", ...new Set(templates.map((t) => t.category || "uncategorized").filter(Boolean))];
    return cats;
  }, [templates]);

  const currentTemplates = groupedTemplates[activeTab] || [];

  const handleAddTemplate = () => {
    setEditingTemplate(null);
    setTemplateModalOpen(true);
  };

  const handleEditTemplate = (template) => {
    setEditingTemplate(template);
    setTemplateModalOpen(true);
  };

  const handleDeleteTemplate = async (template) => {
    const { value } = await Swal.fire({
      icon: "warning",
      title: "Delete Template?",
      html: `Are you sure you want to delete the template <strong>"${template.title}"</strong>?<br/><span class="text-muted small">This action cannot be undone.</span>`,
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!value) return;

    try {
      await deleteNotificationTemplate(template._id);
      toast.success("Template deleted successfully");
      mutate();
    } catch (error) {
      console.error("Error deleting template:", error);
      toast.error(error?.response?.data?.message || "Failed to delete template");
    }
  };

  const toggleDeleteMode = () => {
    if (deleteMode) {
      setSelectedTemplates(new Set());
    }
    setDeleteMode(!deleteMode);
  };

  const toggleTemplateSelection = (templateId) => {
    setSelectedTemplates((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(templateId)) {
        newSet.delete(templateId);
      } else {
        newSet.add(templateId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedTemplates.size === currentTemplates.length) {
      setSelectedTemplates(new Set());
    } else {
      setSelectedTemplates(new Set(currentTemplates.map((t) => t._id)));
    }
  };

  const handleDeleteMultiple = async () => {
    if (selectedTemplates.size === 0) {
      toast.error("Please select at least one template to delete");
      return;
    }

    const { value } = await Swal.fire({
      icon: "warning",
      title: "Delete Templates?",
      html: `Are you sure you want to delete <strong>${selectedTemplates.size}</strong> template(s)?<br/><span class="text-muted small">This action cannot be undone.</span>`,
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!value) return;

    try {
      const deletePromises = Array.from(selectedTemplates).map((id) =>
        deleteNotificationTemplate(id)
      );
      await Promise.all(deletePromises);
      toast.success(`Successfully deleted ${selectedTemplates.size} template(s)`);
      setSelectedTemplates(new Set());
      setDeleteMode(false);
      mutate();
    } catch (error) {
      console.error("Error deleting templates:", error);
      toast.error(error?.response?.data?.message || "Failed to delete templates");
    }
  };

  if (error) {
    toast.error("Failed to load templates");
  }

  return (
    <div className="notification-template-list-page">
      {/* Header */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <h5 className="mb-1 fw-bold" style={{ color: "#1F2937", fontSize: "1.5rem" }}>
            Notification Templates
          </h5>
          <p className="mb-0 small text-muted">Create and manage reusable notification templates</p>
        </div>
        <div className="d-flex gap-2">
          {deleteMode ? (
            <>
              <button
                type="button"
                onClick={toggleDeleteMode}
                className="btn btn-light d-flex align-items-center gap-2"
                style={{
                  borderRadius: "12px",
                  padding: "12px 24px",
                  fontSize: "0.9375rem",
                  fontWeight: 600,
                  border: "1px solid #E5E7EB",
                }}
              >
                <Icon icon="mdi:close" style={{ fontSize: "20px" }} />
                Cancel
              </button>
              {selectedTemplates.size > 0 && (
                <button
                  type="button"
                  onClick={handleDeleteMultiple}
                  className="btn btn-danger d-flex align-items-center gap-2"
                  style={{
                    borderRadius: "12px",
                    padding: "12px 24px",
                    fontSize: "0.9375rem",
                    fontWeight: 600,
                    background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                    border: "none",
                    boxShadow: "0 4px 14px rgba(239, 68, 68, 0.35)",
                  }}
                >
                  <Icon icon="mdi:delete" style={{ fontSize: "20px" }} />
                  Delete ({selectedTemplates.size})
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleDeleteMode}
                className="btn btn-outline-danger d-flex align-items-center gap-2"
                disabled={templates.length === 0 || isLoading}
                style={{
                  borderRadius: "12px",
                  padding: "12px 24px",
                  fontSize: "0.9375rem",
                  fontWeight: 600,
                  border: "2px solid #ef4444",
                  color: templates.length === 0 || isLoading ? "#9CA3AF" : "#ef4444",
                  opacity: templates.length === 0 || isLoading ? 0.5 : 1,
                }}
              >
                <Icon icon="mdi:delete-outline" style={{ fontSize: "20px" }} />
                Delete
              </button>
              <button
                type="button"
                onClick={handleAddTemplate}
                className="btn btn-primary d-flex align-items-center gap-2"
                style={{
                  borderRadius: "12px",
                  padding: "12px 24px",
                  fontSize: "0.9375rem",
                  fontWeight: 600,
                  background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                  border: "none",
                  boxShadow: "0 4px 14px rgba(72, 127, 255, 0.35)",
                }}
              >
                <Icon icon="mdi:plus-circle" style={{ fontSize: "20px" }} />
                Add Template
              </button>
            </>
          )}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="mb-4">
        <div className="d-flex flex-wrap gap-2" style={{ borderBottom: "2px solid #E5E7EB" }}>
          {categories.map((category) => {
            const count = groupedTemplates[category]?.length || 0;
            const isActive = activeTab === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setActiveTab(category)}
                className="btn border-0 rounded-0 d-flex align-items-center gap-2"
                style={{
                  padding: "12px 24px",
                  fontSize: "0.9375rem",
                  fontWeight: 600,
                  background: "transparent",
                  color: isActive ? "#487FFF" : "#6B7280",
                  borderBottom: isActive ? "3px solid #487FFF" : "3px solid transparent",
                  borderRadius: "0",
                  transition: "all 0.2s ease",
                  marginBottom: "-2px",
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.color = "#487FFF";
                    e.currentTarget.style.backgroundColor = "rgba(72, 127, 255, 0.05)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.color = "#6B7280";
                    e.currentTarget.style.backgroundColor = "transparent";
                  }
                }}
              >
                <Icon
                  icon={category === "all" ? "mdi:apps" : "mdi:folder"}
                  style={{ fontSize: "18px" }}
                />
                <span className="text-capitalize">{category === "all" ? "All Templates" : category}</span>
                <span
                  className="badge rounded-pill"
                  style={{
                    background: isActive ? "rgba(72, 127, 255, 0.15)" : "rgba(107, 114, 128, 0.15)",
                    color: isActive ? "#487FFF" : "#6B7280",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Delete Mode Header */}
      {deleteMode && currentTemplates.length > 0 && (
        <div
          className="mb-4 p-3 rounded-3 d-flex align-items-center justify-content-between"
          style={{
            background: "linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.1) 100%)",
            border: "2px solid rgba(239, 68, 68, 0.2)",
          }}
        >
          <div className="d-flex align-items-center gap-3">
            <div className="form-check">
              <input
                className="form-check-input"
                type="checkbox"
                id="selectAllTemplates"
                checked={selectedTemplates.size === currentTemplates.length && currentTemplates.length > 0}
                onChange={handleSelectAll}
                style={{
                  width: "20px",
                  height: "20px",
                  cursor: "pointer",
                  accentColor: "#ef4444",
                }}
              />
              <label
                className="form-check-label fw-bold mb-0"
                htmlFor="selectAllTemplates"
                style={{ cursor: "pointer", fontSize: "0.9375rem", color: "#1F2937" }}
              >
                Select All
              </label>
            </div>
            <span className="fw-semibold" style={{ color: "#ef4444", fontSize: "0.9375rem" }}>
              {selectedTemplates.size} of {currentTemplates.length} selected
            </span>
          </div>
        </div>
      )}

      {/* Templates Grid */}
      <div className="card border-0 shadow-sm" style={{ borderRadius: "12px", background: "var(--base, #fff)" }}>
        <div className="p-4">
          {isLoading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status" />
              <p className="mt-2 mb-0 text-muted small">Loading templates...</p>
            </div>
          ) : currentTemplates.length === 0 ? (
            <div className="text-center py-5">
              <div className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 72, height: 72, background: "#F3F4F6" }}>
                <Icon icon="mdi:file-document-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
              </div>
              <p className="mb-0 text-muted fw-medium">No templates found</p>
              <p className="mb-0 small text-muted mt-1">
                {activeTab === "all" ? "Create your first template to get started." : `No templates in "${activeTab}" category.`}
              </p>
              {activeTab === "all" && (
                <button
                  type="button"
                  onClick={handleAddTemplate}
                  className="btn btn-primary mt-3 d-inline-flex align-items-center gap-2"
                  style={{
                    borderRadius: "12px",
                    padding: "10px 20px",
                    fontSize: "0.9375rem",
                    fontWeight: 600,
                  }}
                >
                  <Icon icon="mdi:plus-circle" style={{ fontSize: "18px" }} />
                  Add Template
                </button>
              )}
            </div>
          ) : (
            <div className="row g-4">
              {currentTemplates.map((template) => {
                const isSelected = selectedTemplates.has(template._id);
                return (
                  <div key={template._id} className="col-12 col-md-6 col-lg-4">
                    <div
                      className="card h-100 border-0 shadow-sm position-relative"
                      style={{
                        borderRadius: "12px",
                        background: isSelected ? "rgba(239, 68, 68, 0.05)" : "#fff",
                        border: isSelected ? "2px solid #ef4444" : "1px solid #E5E7EB",
                        transition: "all 0.3s ease",
                        transform: isSelected ? "scale(0.98)" : "scale(1)",
                        cursor: deleteMode ? "default" : "pointer",
                      }}
                      onMouseEnter={(e) => {
                        if (!deleteMode) {
                          e.currentTarget.style.borderColor = "#487FFF";
                          e.currentTarget.style.boxShadow = "0 8px 24px rgba(72, 127, 255, 0.15)";
                          e.currentTarget.style.transform = "translateY(-4px)";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!deleteMode) {
                          e.currentTarget.style.borderColor = "#E5E7EB";
                          e.currentTarget.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.05)";
                          e.currentTarget.style.transform = "translateY(0)";
                        }
                      }}
                      onClick={() => {
                        if (!deleteMode) {
                          handleEditTemplate(template);
                        }
                      }}
                    >
                      {/* Checkbox */}
                      {deleteMode && (
                        <div
                          className="position-absolute"
                          style={{
                            top: "12px",
                            left: "12px",
                            zIndex: 10,
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleTemplateSelection(template._id);
                          }}
                        >
                          <div
                            className="d-flex align-items-center justify-content-center rounded-circle"
                            style={{
                              width: "24px",
                              height: "24px",
                              background: isSelected ? "#ef4444" : "#fff",
                              border: `2px solid ${isSelected ? "#ef4444" : "#D1D5DB"}`,
                              cursor: "pointer",
                              transition: "all 0.2s ease",
                              boxShadow: isSelected ? "0 2px 8px rgba(239, 68, 68, 0.3)" : "0 1px 3px rgba(0, 0, 0, 0.1)",
                            }}
                          >
                            {isSelected && (
                              <Icon icon="mdi:check" style={{ fontSize: "16px", color: "#fff", fontWeight: "bold" }} />
                            )}
                          </div>
                        </div>
                      )}

                      {/* Image */}
                      {template.image ? (
                        <div
                          className="w-100"
                          style={{
                            height: "200px",
                            background: "#E5E7EB",
                            borderTopLeftRadius: "12px",
                            borderTopRightRadius: "12px",
                            overflow: "hidden",
                          }}
                        >
                          <img
                            src={template.image.startsWith("http") ? template.image : getImageUrl(template.image)}
                            alt={template.title}
                            className="w-100 h-100 object-fit-cover"
                            onError={(e) => {
                              e.target.style.display = "none";
                              e.target.parentElement.innerHTML = `
                                <div class="d-flex align-items-center justify-content-center h-100" style="background: linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%);">
                                  <Icon icon="mdi:image-off" style="font-size: 48px; color: #9CA3AF;" />
                                </div>
                              `;
                            }}
                          />
                        </div>
                      ) : (
                        <div
                          className="w-100 d-flex align-items-center justify-content-center"
                          style={{
                            height: "200px",
                            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)",
                            borderTopLeftRadius: "12px",
                            borderTopRightRadius: "12px",
                          }}
                        >
                          <Icon icon="mdi:image-off-outline" style={{ fontSize: "48px", color: "#9CA3AF" }} />
                        </div>
                      )}

                      {/* Content */}
                      <div className="card-body p-4">
                        <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
                          <h6 className="mb-0 fw-bold flex-grow-1" style={{ fontSize: "1rem", color: "#1F2937" }}>
                            {template.title}
                          </h6>
                          {!deleteMode && (
                            <div className="d-flex gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleEditTemplate(template);
                                }}
                                className="btn btn-sm btn-light d-flex align-items-center justify-content-center"
                                style={{
                                  width: "32px",
                                  height: "32px",
                                  borderRadius: "8px",
                                  padding: 0,
                                }}
                                title="Edit"
                              >
                                <Icon icon="mdi:pencil" style={{ fontSize: "16px", color: "#487FFF" }} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteTemplate(template);
                                }}
                                className="btn btn-sm btn-light d-flex align-items-center justify-content-center"
                                style={{
                                  width: "32px",
                                  height: "32px",
                                  borderRadius: "8px",
                                  padding: 0,
                                }}
                                title="Delete"
                              >
                                <Icon icon="mdi:delete" style={{ fontSize: "16px", color: "#ef4444" }} />
                              </button>
                            </div>
                          )}
                        </div>

                        <p className="mb-3 small text-muted" style={{ fontSize: "0.875rem", lineHeight: 1.6 }}>
                          {template.body}
                        </p>

                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <span
                            className="badge rounded-pill"
                            style={{
                              background: "rgba(72, 127, 255, 0.12)",
                              color: "#487FFF",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                              textTransform: "capitalize",
                            }}
                          >
                            {template.category || "uncategorized"}
                          </span>
                          {template.createdAt && (
                            <span className="small text-muted">
                              {moment(template.createdAt).format("DD MMM YYYY")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Template Modal */}
      <NotificationTemplateModal
        open={templateModalOpen}
        setOpen={setTemplateModalOpen}
        template={editingTemplate}
        onSuccess={() => {
          mutate();
          setTemplateModalOpen(false);
          setEditingTemplate(null);
        }}
      />
    </div>
  );
};

export default NotificationTemplateListLayer;
