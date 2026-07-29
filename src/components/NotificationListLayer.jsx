"use client";

import * as React from "react";
import { Icon } from "@iconify/react/dist/iconify.js";
import moment from "moment";
import { useRouter } from "next/navigation";
import { Modal } from "react-bootstrap";
import { getNotifications, deleteNotifications } from "@/services/notificationApi";
import SendNotificationModal from "./model/SendNotificationModal";
import NotificationTemplateListLayer from "./NotificationTemplateListLayer";
import ScheduledAutoNotificationsLayer from "./ScheduledAutoNotificationsLayer";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import { useImageUrl } from "@/lib/imageUtils";
import { useApp } from "@/context/AppContext";

const NotificationListLayer = () => {
  const router = useRouter();
  const { selectedApp } = useApp();
  const packageName = selectedApp?.packageName;

  const [activeTab, setActiveTab] = React.useState("history");
  const [notifications, setNotifications] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [sendModalOpen, setSendModalOpen] = React.useState(false);
  const [deleteMode, setDeleteMode] = React.useState(false);
  const [selectedNotifications, setSelectedNotifications] = React.useState(new Set());
  const [deleting, setDeleting] = React.useState(false);
  const [userListModalOpen, setUserListModalOpen] = React.useState(false);
  const [selectedNotificationUsers, setSelectedNotificationUsers] = React.useState([]);
  const getImageUrl = useImageUrl();

  const fetchNotifications = React.useCallback(async () => {
    try {
      setLoading(true);
      const payload = packageName ? { packageName } : {};
      const data = await getNotifications(payload);
      setNotifications(data || []);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      toast.error("Failed to load notifications");
    } finally {
      setLoading(false);
    }
  }, [packageName]);

  React.useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleSendSuccess = () => {
    fetchNotifications();
    setSendModalOpen(false);
  };

  const toggleDeleteMode = () => {
    if (deleteMode) {
      // Exiting delete mode - reset selections
      setSelectedNotifications(new Set());
    }
    setDeleteMode(!deleteMode);
  };

  const toggleNotificationSelection = (notificationId) => {
    setSelectedNotifications((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(notificationId)) {
        newSet.delete(notificationId);
      } else {
        newSet.add(notificationId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedNotifications.size === notifications.length) {
      setSelectedNotifications(new Set());
    } else {
      setSelectedNotifications(new Set(notifications.map((n) => n._id)));
    }
  };

  const handleDelete = async () => {
    if (selectedNotifications.size === 0) {
      toast.error("Please select at least one notification to delete");
      return;
    }

    const { value } = await Swal.fire({
      icon: "warning",
      title: "Delete Notifications?",
      html: `Are you sure you want to delete <strong>${selectedNotifications.size}</strong> notification(s)?<br/><span class="text-muted small">This action cannot be undone.</span>`,
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!value) return;

    setDeleting(true);
    try {
      await deleteNotifications({
        notificationIds: Array.from(selectedNotifications),
      });
      toast.success(`Successfully deleted ${selectedNotifications.size} notification(s)`);
      setSelectedNotifications(new Set());
      setDeleteMode(false);
      fetchNotifications();
    } catch (error) {
      console.error("Error deleting notifications:", error);
      toast.error(error?.response?.data?.message || "Failed to delete notifications");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="notification-list-page">
      {/* Header */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <h5 className="mb-1 fw-bold" style={{ color: "#1F2937", fontSize: "1.5rem" }}>
            Notifications
          </h5>
          <p className="mb-0 small text-muted">Manage and send notifications to users</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-4">
        <div className="d-flex gap-2" style={{ borderBottom: "2px solid #E5E7EB" }}>
          <button
            type="button"
            onClick={() => {
              setActiveTab("history");
              setDeleteMode(false);
              setSelectedNotifications(new Set());
            }}
            className="btn border-0 rounded-0 d-flex align-items-center gap-2"
            style={{
              padding: "12px 24px",
              fontSize: "0.9375rem",
              fontWeight: 600,
              background: "transparent",
              color: activeTab === "history" ? "#487FFF" : "#6B7280",
              borderBottom: activeTab === "history" ? "3px solid #487FFF" : "3px solid transparent",
              borderRadius: "0",
              transition: "all 0.2s ease",
              marginBottom: "-2px",
            }}
            onMouseEnter={(e) => {
              if (activeTab !== "history") {
                e.currentTarget.style.color = "#487FFF";
                e.currentTarget.style.backgroundColor = "rgba(72, 127, 255, 0.05)";
              }
            }}
            onMouseLeave={(e) => {
              if (activeTab !== "history") {
                e.currentTarget.style.color = "#6B7280";
                e.currentTarget.style.backgroundColor = "transparent";
              }
            }}
          >
            <Icon icon="mdi:history" style={{ fontSize: "18px" }} />
            Notification History
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("scheduled");
              setDeleteMode(false);
              setSelectedNotifications(new Set());
            }}
            className="btn border-0 rounded-0 d-flex align-items-center gap-2"
            style={{
              padding: "12px 24px",
              fontSize: "0.9375rem",
              fontWeight: 600,
              background: "transparent",
              color: activeTab === "scheduled" ? "#487FFF" : "#6B7280",
              borderBottom: activeTab === "scheduled" ? "3px solid #487FFF" : "3px solid transparent",
              borderRadius: "0",
              transition: "all 0.2s ease",
              marginBottom: "-2px",
            }}
            onMouseEnter={(e) => {
              if (activeTab !== "scheduled") {
                e.currentTarget.style.color = "#487FFF";
                e.currentTarget.style.backgroundColor = "rgba(72, 127, 255, 0.05)";
              }
            }}
            onMouseLeave={(e) => {
              if (activeTab !== "scheduled") {
                e.currentTarget.style.color = "#6B7280";
                e.currentTarget.style.backgroundColor = "transparent";
              }
            }}
          >
            <Icon icon="mdi:calendar-clock" style={{ fontSize: "18px" }} />
            Scheduled auto
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("template");
              setDeleteMode(false);
              setSelectedNotifications(new Set());
            }}
            className="btn border-0 rounded-0 d-flex align-items-center gap-2"
            style={{
              padding: "12px 24px",
              fontSize: "0.9375rem",
              fontWeight: 600,
              background: "transparent",
              color: activeTab === "template" ? "#487FFF" : "#6B7280",
              borderBottom: activeTab === "template" ? "3px solid #487FFF" : "3px solid transparent",
              borderRadius: "0",
              transition: "all 0.2s ease",
              marginBottom: "-2px",
            }}
            onMouseEnter={(e) => {
              if (activeTab !== "template") {
                e.currentTarget.style.color = "#487FFF";
                e.currentTarget.style.backgroundColor = "rgba(72, 127, 255, 0.05)";
              }
            }}
            onMouseLeave={(e) => {
              if (activeTab !== "template") {
                e.currentTarget.style.color = "#6B7280";
                e.currentTarget.style.backgroundColor = "transparent";
              }
            }}
          >
            <Icon icon="mdi:file-document-edit" style={{ fontSize: "18px" }} />
            Template
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === "template" ? (
        <NotificationTemplateListLayer />
      ) : activeTab === "scheduled" ? (
        <ScheduledAutoNotificationsLayer />
      ) : (
        <>
          {/* Header Actions for History Tab */}
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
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
                disabled={deleting}
              >
                <Icon icon="mdi:close" style={{ fontSize: "20px" }} />
                Cancel
              </button>
              {selectedNotifications.size > 0 && (
                <button
                  type="button"
                  onClick={handleDelete}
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
                  disabled={deleting}
                >
                  {deleting ? (
                    <>
                      <div className="spinner-border spinner-border-sm" style={{ width: "16px", height: "16px" }} />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Icon icon="mdi:delete" style={{ fontSize: "20px" }} />
                      Delete ({selectedNotifications.size})
                    </>
                  )}
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleDeleteMode}
                className="btn btn-outline-danger d-flex align-items-center gap-2"
                disabled={notifications.length === 0 || loading}
                style={{
                  borderRadius: "12px",
                  padding: "12px 24px",
                  fontSize: "0.9375rem",
                  fontWeight: 600,
                  border: "2px solid #ef4444",
                  color: notifications.length === 0 || loading ? "#9CA3AF" : "#ef4444",
                  backgroundColor: notifications.length === 0 || loading ? "transparent" : "transparent",
                  cursor: notifications.length === 0 || loading ? "not-allowed" : "pointer",
                  opacity: notifications.length === 0 || loading ? 0.5 : 1,
                }}
                onMouseEnter={(e) => {
                  if (notifications.length > 0 && !loading) {
                    e.currentTarget.style.backgroundColor = "rgba(239, 68, 68, 0.1)";
                    e.currentTarget.style.color = "#ef4444";
                  }
                }}
                onMouseLeave={(e) => {
                  if (notifications.length > 0 && !loading) {
                    e.currentTarget.style.backgroundColor = "transparent";
                    e.currentTarget.style.color = "#ef4444";
                  }
                }}
              >
                <Icon icon="mdi:delete-outline" style={{ fontSize: "20px" }} />
                Delete
              </button>
              <button
                type="button"
                onClick={() => setSendModalOpen(true)}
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
                <Icon icon="mdi:bell-plus" style={{ fontSize: "20px" }} />
                Send Notification
              </button>
              </>
              )}
            </div>
          </div>

          {/* Delete Mode Header */}
      {deleteMode && notifications.length > 0 && (
        <div
          className="mb-4 p-3 rounded-3 d-flex align-items-center justify-content-between"
          style={{
            background: "linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.1) 100%)",
            border: "2px solid rgba(239, 68, 68, 0.2)",
          }}
        >
          <div className="d-flex align-items-center gap-3">
            <div
              className="form-check"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <input
                className="form-check-input"
                type="checkbox"
                id="selectAllNotifications"
                checked={selectedNotifications.size === notifications.length && notifications.length > 0}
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
                htmlFor="selectAllNotifications"
                style={{ cursor: "pointer", fontSize: "0.9375rem", color: "#1F2937" }}
              >
                Select All
              </label>
            </div>
            <span className="fw-semibold" style={{ color: "#ef4444", fontSize: "0.9375rem" }}>
              {selectedNotifications.size} of {notifications.length} selected
            </span>
          </div>
        </div>
      )}

      {/* Notifications List */}
      <div className="card border-0 shadow-sm" style={{ borderRadius: "12px", background: "var(--base, #fff)" }}>
        <div className="p-4">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status" />
              <p className="mt-2 mb-0 text-muted small">Loading notifications...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-5">
              <div className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 72, height: 72, background: "#F3F4F6" }}>
                <Icon icon="mdi:bell-off-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
              </div>
              <p className="mb-0 text-muted fw-medium">No notifications yet</p>
              <p className="mb-0 small text-muted mt-1">Send your first notification to get started.</p>
            </div>
          ) : (
            <div className="row g-3">
              {notifications.map((notification) => {
                const isSelected = selectedNotifications.has(notification._id);
                const clickCount =
                  typeof notification.clickCount === "number"
                    ? notification.clickCount
                    : Array.isArray(notification.clicks)
                      ? notification.clicks.length
                      : 0;
                return (
                  <div key={notification._id} className="col-12">
                    <div
                      className="p-4 rounded-3 border position-relative"
                      style={{
                        background: isSelected ? "rgba(239, 68, 68, 0.05)" : "#F9FAFB",
                        borderColor: isSelected ? "#ef4444" : "#E5E7EB",
                        borderWidth: isSelected ? "2px" : "1px",
                        transition: "all 0.3s ease",
                        transform: isSelected ? "scale(0.98)" : "scale(1)",
                      }}
                      onMouseEnter={(e) => {
                        if (!deleteMode) {
                          e.currentTarget.style.background = "#fff";
                          e.currentTarget.style.borderColor = "#487FFF";
                          e.currentTarget.style.boxShadow = "0 4px 12px rgba(72, 127, 255, 0.1)";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!deleteMode) {
                          e.currentTarget.style.background = "#F9FAFB";
                          e.currentTarget.style.borderColor = "#E5E7EB";
                          e.currentTarget.style.boxShadow = "none";
                        }
                      }}
                    >
                      {/* Checkbox - appears when in delete mode */}
                      {deleteMode && (
                        <div
                          className="position-absolute d-flex align-items-center justify-content-center"
                          style={{
                            top: "20px",
                            left: "20px",
                            zIndex: 10,
                            width: "24px",
                            height: "24px",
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
                            onClick={() => toggleNotificationSelection(notification._id)}
                            onMouseEnter={(e) => {
                              if (!isSelected) {
                                e.currentTarget.style.borderColor = "#ef4444";
                                e.currentTarget.style.transform = "scale(1.15)";
                                e.currentTarget.style.boxShadow = "0 2px 6px rgba(239, 68, 68, 0.2)";
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (!isSelected) {
                                e.currentTarget.style.borderColor = "#D1D5DB";
                                e.currentTarget.style.transform = "scale(1)";
                                e.currentTarget.style.boxShadow = "0 1px 3px rgba(0, 0, 0, 0.1)";
                              }
                            }}
                          >
                            {isSelected && (
                              <Icon icon="mdi:check" style={{ fontSize: "16px", color: "#fff", fontWeight: "bold" }} />
                            )}
                          </div>
                        </div>
                      )}

                      <div className="d-flex gap-3" style={{ paddingLeft: deleteMode ? "44px" : "0" }}>
                      {/* Image or Icon Placeholder */}
                      {notification.image ? (
                        <div
                          className="flex-shrink-0 rounded-3 overflow-hidden"
                          style={{
                            width: "80px",
                            height: "80px",
                            background: "#E5E7EB",
                            border: "1px solid #E5E7EB",
                          }}
                        >
                          <img
                            src={notification.image.startsWith("http") ? notification.image : getImageUrl(notification.image)}
                            alt={notification.title}
                            className="w-100 h-100 object-fit-cover"
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                        </div>
                      ) : (
                        <div
                          className="flex-shrink-0 rounded-3 d-flex align-items-center justify-content-center"
                          style={{
                            width: "80px",
                            height: "80px",
                            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)",
                            border: "1px solid rgba(72, 127, 255, 0.2)",
                          }}
                        >
                          <Icon icon="mdi:bell-outline" style={{ fontSize: "32px", color: "#8B5CF6" }} />
                        </div>
                      )}

                      {/* Content */}
                      <div className="flex-grow-1 min-w-0">
                        <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
                          <div className="flex-grow-1 min-w-0">
                            <h6 className="mb-1 fw-bold" style={{ fontSize: "1rem", color: "#1F2937" }}>
                              {notification.title}
                            </h6>
                            <p className="mb-0 small text-muted" style={{ fontSize: "0.875rem", lineHeight: 1.5 }}>
                              {notification.description || notification.body}
                            </p>
                          </div>
                        </div>

                        {/* Meta Info */}
                        <div className="d-flex flex-wrap align-items-center gap-3 mt-2">
                          <div className="d-flex align-items-center gap-1 small text-muted">
                            <Icon icon="mdi:calendar-clock" style={{ fontSize: "14px" }} />
                            <span>{moment(notification.createdAt).format("DD MMM YYYY, hh:mm A")}</span>
                          </div>
                          <div className="d-flex align-items-center gap-1 small">
                            {notification.userIds && notification.userIds.length === 0 ? (
                              <>
                                <Icon icon="mdi:broadcast" style={{ fontSize: "14px", color: "#10B981" }} />
                                <span style={{ color: "#10B981", fontWeight: 600 }}>Broadcast (All Users)</span>
                              </>
                            ) : (
                              <>
                                <Icon icon="mdi:account-multiple" style={{ fontSize: "14px", color: "#487FFF" }} />
                                <span
                                  onClick={() => {
                                    if (notification.users && notification.users.length > 0) {
                                      setSelectedNotificationUsers(notification.users);
                                      setUserListModalOpen(true);
                                    }
                                  }}
                                  style={{
                                    color: "#487FFF",
                                    fontWeight: 600,
                                    cursor: notification.users && notification.users.length > 0 ? "pointer" : "default",
                                    textDecoration: notification.users && notification.users.length > 0 ? "underline" : "none",
                                  }}
                                  onMouseEnter={(e) => {
                                    if (notification.users && notification.users.length > 0) {
                                      e.currentTarget.style.color = "#5A8FFF";
                                    }
                                  }}
                                  onMouseLeave={(e) => {
                                    if (notification.users && notification.users.length > 0) {
                                      e.currentTarget.style.color = "#487FFF";
                                    }
                                  }}
                                >
                                  {notification.users?.length || notification.userIds?.length || 0} User(s)
                                </span>
                              </>
                            )}
                          </div>
                          <div
                            className="d-flex align-items-center gap-1 small"
                            title="Users who opened the notification from the app (recorded via click API)"
                          >
                            <Icon icon="mdi:cursor-default-click" style={{ fontSize: "14px", color: "#F59E0B" }} />
                            <span style={{ color: "#92400E", fontWeight: 600 }}>
                              {clickCount} {clickCount === 1 ? "click" : "clicks"}
                            </span>
                          </div>
                          {notification.isActive !== undefined && (
                            <div className="d-flex align-items-center gap-1">
                              <span
                                className="badge rounded-pill"
                                style={{
                                  background: notification.isActive ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)",
                                  color: notification.isActive ? "#047857" : "#b91c1c",
                                  fontSize: "0.75rem",
                                  fontWeight: 600,
                                }}
                              >
                                {notification.isActive ? "Active" : "Inactive"}
                              </span>
                            </div>
                          )}
                        </div>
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
        </>
      )}

      {/* Send Notification Modal */}
      <SendNotificationModal
        open={sendModalOpen}
        onClose={() => setSendModalOpen(false)}
        onSuccess={handleSendSuccess}
        broadcastOnly={true}
      />

      {/* User List Modal */}
      <Modal
        show={userListModalOpen}
        onHide={() => {
          setUserListModalOpen(false);
          setSelectedNotificationUsers([]);
        }}
        centered
        size="lg"
        className="modern-modal"
      >
        <Modal.Header
          closeButton
          className="border-0 pb-0"
          style={{
            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)",
            padding: "24px 28px",
            borderRadius: "16px 16px 0 0",
          }}
        >
          <div className="w-100">
            <div className="d-flex align-items-center gap-2 mb-2">
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, #487FFF, #8B5CF6)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 12px rgba(72, 127, 255, 0.3)",
                }}
              >
                <Icon icon="mdi:account-multiple" className="text-white" style={{ fontSize: "20px" }} />
              </div>
              <div className="flex-grow-1">
                <h4 className="mb-0 fw-bold" style={{ color: "#2d3748", fontSize: "24px" }}>
                  Notification Recipients
                </h4>
                <p className="mb-0 text-muted" style={{ fontSize: "13px" }}>
                  {selectedNotificationUsers.length} user(s) received this notification
                </p>
              </div>
            </div>
          </div>
        </Modal.Header>

        <Modal.Body className="bg-light" style={{ padding: "28px", maxHeight: "70vh", overflowY: "auto" }}>
          {selectedNotificationUsers.length === 0 ? (
            <div className="text-center py-5">
              <div className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 72, height: 72, background: "#F3F4F6" }}>
                <Icon icon="mdi:account-off-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
              </div>
              <p className="mb-0 text-muted fw-medium">No users found</p>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {selectedNotificationUsers.map((user) => (
                <div
                  key={user._id}
                  className="p-4 rounded-3 border bg-white"
                  style={{
                    borderColor: "#E5E7EB",
                    transition: "all 0.2s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = "#487FFF";
                    e.currentTarget.style.boxShadow = "0 4px 12px rgba(72, 127, 255, 0.1)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "#E5E7EB";
                    e.currentTarget.style.boxShadow = "none";
                  }}
                >
                  <div className="d-flex align-items-start justify-content-between gap-3">
                    <div className="flex-grow-1">
                      <div className="d-flex align-items-center gap-2 mb-3">
                        <div
                          className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                          style={{
                            width: "48px",
                            height: "48px",
                            background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                            color: "#fff",
                            fontWeight: 600,
                            fontSize: "1.125rem",
                          }}
                        >
                          {user.name ? user.name.charAt(0).toUpperCase() : user.email ? user.email.charAt(0).toUpperCase() : "U"}
                        </div>
                        <div className="flex-grow-1 min-w-0">
                          <h6 className="mb-0 fw-bold" style={{ fontSize: "1rem", color: "#1F2937" }}>
                            {user.name || user.email || "User"}
                          </h6>
                          <p className="mb-0 small text-muted" style={{ fontSize: "0.8125rem" }}>
                            ID: {user._id}
                          </p>
                        </div>
                      </div>

                      <div className="row g-2">
                        {[
                          {
                            label: "Manufacturer",
                            value: user.deviceInfo?.manufacturer || "—",
                            icon: "mdi:cellphone",
                            color: "#487FFF",
                            bg: "rgba(72, 127, 255, 0.12)",
                          },
                          {
                            label: "Location",
                            value: user.deviceInfo?.location || "—",
                            icon: "mdi:map-marker",
                            color: "#10B981",
                            bg: "rgba(16, 185, 129, 0.12)",
                          },
                          {
                            label: "Images Created",
                            value: user.creationCount?.image ?? 0,
                            icon: "mdi:image-multiple",
                            color: "#A855F7",
                            bg: "rgba(168, 85, 247, 0.12)",
                          },
                          {
                            label: "App Opens",
                            value: user.appOpenCount ?? 0,
                            icon: "mdi:cellphone",
                            color: "#F59E0B",
                            bg: "rgba(245, 158, 11, 0.12)",
                          },
                        ].map(({ label, value, icon, color, bg }) => (
                          <div key={label} className="col-12 col-sm-6">
                            <div
                              className="p-2 rounded-2 d-flex align-items-center gap-2"
                              style={{ background: "#F9FAFB", border: `1px solid ${color}40` }}
                            >
                              <div className="d-flex align-items-center justify-content-center rounded-2 flex-shrink-0" style={{ width: 32, height: 32, background: bg }}>
                                <Icon icon={icon} style={{ fontSize: "16px", color }} />
                              </div>
                              <div className="min-w-0">
                                <span className="d-block" style={{ fontSize: "0.6875rem", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</span>
                                <span className="fw-medium" style={{ fontSize: "0.875rem", color: "#1F2937" }}>{value}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        router.push(`/user-details/${user._id}`);
                        setUserListModalOpen(false);
                      }}
                      className="btn btn-primary d-flex align-items-center gap-2 flex-shrink-0"
                      style={{
                        borderRadius: "8px",
                        padding: "8px 16px",
                        fontSize: "0.875rem",
                        fontWeight: 600,
                        background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                        border: "none",
                        height: "fit-content",
                      }}
                    >
                      <Icon icon="mdi:account-circle" style={{ fontSize: "18px" }} />
                      View Profile
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default NotificationListLayer;
