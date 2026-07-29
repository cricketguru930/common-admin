"use client";

import * as React from "react";
import { Icon } from "@iconify/react/dist/iconify.js";
import moment from "moment";
import { useRouter } from "next/navigation";
import { Modal } from "react-bootstrap";
import useSWR from "swr";
import { getNotifications, deleteNotifications } from "@/services/notificationApi";
import SendNotificationModal from "../model/SendNotificationModal";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import { useImageUrl } from "@/lib/imageUtils";

const UserNotificationsSection = ({ userId }) => {
  const router = useRouter();
  const [sendModalOpen, setSendModalOpen] = React.useState(false);
  const [deleteMode, setDeleteMode] = React.useState(false);
  const [selectedNotifications, setSelectedNotifications] = React.useState(new Set());
  const [deleting, setDeleting] = React.useState(false);
  const [userListModalOpen, setUserListModalOpen] = React.useState(false);
  const [selectedNotificationUsers, setSelectedNotificationUsers] = React.useState([]);
  const getImageUrl = useImageUrl();

  // Use SWR for caching and automatic revalidation
  const { data: notifications = [], error, isLoading: loading, mutate } = useSWR(
    userId ? ["user-notifications", userId] : null,
    () => getNotifications({ userId: userId }),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      dedupingInterval: 5000, // Cache for 5 seconds
    }
  );

  React.useEffect(() => {
    if (error) {
      console.error("Error fetching notifications:", error);
      toast.error("Failed to load notifications");
    }
  }, [error]);

  const handleSendSuccess = () => {
    mutate(); // Refresh notifications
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
      mutate(); // Refresh notifications
    } catch (error) {
      console.error("Error deleting notifications:", error);
      toast.error(error?.response?.data?.message || "Failed to delete notifications");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      {/* Header with Send Button */}
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div>
          <h6 className="mb-1 fw-bold" style={{ fontSize: "1.125rem", color: "#1F2937" }}>
            User Notifications
          </h6>
          <p className="mb-0 small text-muted">Notifications sent to this user</p>
        </div>
        <div className="d-flex gap-2">
          {deleteMode ? (
            <>
              <button
                type="button"
                onClick={toggleDeleteMode}
                className="btn btn-light d-flex align-items-center gap-2"
                style={{
                  borderRadius: "10px",
                  padding: "10px 20px",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  border: "1px solid #E5E7EB",
                }}
                disabled={deleting}
              >
                <Icon icon="mdi:close" style={{ fontSize: "18px" }} />
                Cancel
              </button>
              {selectedNotifications.size > 0 && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="btn btn-danger d-flex align-items-center gap-2"
                  style={{
                    borderRadius: "10px",
                    padding: "10px 20px",
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                    border: "none",
                    boxShadow: "0 4px 12px rgba(239, 68, 68, 0.35)",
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
                      <Icon icon="mdi:delete" style={{ fontSize: "18px" }} />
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
                  borderRadius: "10px",
                  padding: "10px 20px",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  border: "2px solid #ef4444",
                  color: notifications.length === 0 || loading ? "#9CA3AF" : "#ef4444",
                  backgroundColor: "transparent",
                  cursor: notifications.length === 0 || loading ? "not-allowed" : "pointer",
                  opacity: notifications.length === 0 || loading ? 0.5 : 1,
                }}
                onMouseEnter={(e) => {
                  if (notifications.length > 0 && !loading && !e.currentTarget.disabled) {
                    e.currentTarget.style.backgroundColor = "rgba(239, 68, 68, 0.1)";
                    e.currentTarget.style.color = "#ef4444";
                  }
                }}
                onMouseLeave={(e) => {
                  if (notifications.length > 0 && !loading && !e.currentTarget.disabled) {
                    e.currentTarget.style.backgroundColor = "transparent";
                    e.currentTarget.style.color = "#ef4444";
                  }
                }}
              >
                <Icon icon="mdi:delete-outline" style={{ fontSize: "18px" }} />
                Delete
              </button>
              <button
                type="button"
                onClick={() => setSendModalOpen(true)}
                className="btn btn-primary d-flex align-items-center gap-2"
                style={{
                  borderRadius: "10px",
                  padding: "10px 20px",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                  border: "none",
                  boxShadow: "0 4px 12px rgba(72, 127, 255, 0.25)",
                }}
              >
                <Icon icon="mdi:bell-plus" style={{ fontSize: "18px" }} />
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
                id="selectAllUserNotifications"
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
                htmlFor="selectAllUserNotifications"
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
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="mt-2 mb-0 text-muted small">Loading notifications…</p>
        </div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-5">
          <div className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 72, height: 72, background: "#F3F4F6" }}>
            <Icon icon="mdi:bell-off-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
          </div>
          <p className="mb-0 text-muted fw-medium">No notifications yet</p>
          <p className="mb-0 small text-muted mt-1">Send a notification to this user to get started.</p>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {notifications.map((notification) => {
            const isSelected = selectedNotifications.has(notification._id);
            const clickCount =
              typeof notification.clickCount === "number"
                ? notification.clickCount
                : Array.isArray(notification.clicks)
                  ? notification.clicks.length
                  : 0;
            return (
              <div
                key={notification._id}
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
                    <div
                      className="d-flex align-items-center gap-1 small"
                      title="Users who opened this notification from the app"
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
            );
          })}
        </div>
      )}

      {/* Send Notification Modal */}
      <SendNotificationModal
        open={sendModalOpen}
        onClose={() => setSendModalOpen(false)}
        onSuccess={handleSendSuccess}
        userId={userId}
      />
    </>
  );
};

export default UserNotificationsSection;
