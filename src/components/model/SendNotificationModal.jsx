"use client";

import * as React from "react";
import { Modal } from "react-bootstrap";
import { Icon } from "@iconify/react/dist/iconify.js";
import { sendNotification } from "@/services/notificationApi";
import toast from "react-hot-toast";
import axiosInstance from "@/axiosInstance/axiosInstance";
import useUsersList from "@/hook/useUsersList";
import useSWR from "swr";
import { getNotificationTemplates } from "@/services/notificationTemplateApi";
import { useImageUrl, resolveAppIconSrc, appIconImgProps } from "@/lib/imageUtils";
import useAppList from "@/hook/useAppList";

const PREDEFINED_TOPICS = [
  { value: "all_users", label: "all_users" },
  { value: "non_gujarat_users", label: "non_gujarat_users" },
];

const SendNotificationModal = ({ open, onClose, onSuccess, userId = null, broadcastOnly = false }) => {
  const { data: apps = [] } = useAppList();
  const allApps = Array.isArray(apps) ? apps : [];

  const [loading, setLoading] = React.useState(false);
  const [formData, setFormData] = React.useState({
    title: "",
    body: "",
    url: "",
    image: "",
    userIds: userId ? [userId] : [],
    sendToAll: broadcastOnly || !userId,
    selectedPackageNames: [],
    topicType: "all_users",
    customTopic: "",
  });
  const [imageFile, setImageFile] = React.useState(null);
  const [imagePreview, setImagePreview] = React.useState(null);
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [showUserSelector, setShowUserSelector] = React.useState(false);
  const [showAppSelector, setShowAppSelector] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [showTemplateSelector, setShowTemplateSelector] = React.useState(false);
  const [selectedCategory, setSelectedCategory] = React.useState("");
  const [selectedTemplate, setSelectedTemplate] = React.useState(null);
  const fileInputRef = React.useRef(null);
  const getImageUrl = useImageUrl();

  // Fetch notification templates
  const { data: templates = [] } = useSWR(
    open ? "notification-templates-for-send" : null,
    getNotificationTemplates,
    { revalidateOnFocus: false }
  );

  // Get unique categories
  const categories = React.useMemo(() => {
    const cats = new Set();
    templates.forEach((t) => {
      if (t.category && t.category.trim()) {
        cats.add(t.category);
      }
    });
    return Array.from(cats).sort();
  }, [templates]);

  // Filter templates by selected category
  const filteredTemplates = React.useMemo(() => {
    if (!selectedCategory) return [];
    return templates.filter((t) => t.category === selectedCategory);
  }, [templates, selectedCategory]);

  // Handle template selection
  const handleTemplateSelect = (template) => {
    setFormData((prev) => ({
      ...prev,
      title: template.title || "",
      body: template.body || "",
      url: template.url || "",
      image: template.image || "",
    }));
    if (template.image) {
      const imageUrl = template.image.startsWith("http") ? template.image : getImageUrl(template.image);
      setImagePreview(imageUrl);
      setImageFile(null);
    } else {
      setImagePreview(null);
      setImageFile(null);
    }
    setSelectedTemplate(template);
    setShowTemplateSelector(false);
    toast.success("Template loaded! You can edit the fields as needed.");
  };

  // Clear template selection when form is manually edited
  const handleManualEdit = (e) => {
    if (selectedTemplate) {
      setSelectedTemplate(null);
    }
    handleInputChange(e);
  };

  // Fetch users for selection (only if not single user mode and not broadcast only)
  // Only fetch when user selector is shown (not broadcast only, not single user mode)
  // Pass null as filterData to prevent API call when broadcastOnly is true
  const shouldFetchUsers = !userId && !broadcastOnly && showUserSelector;
  const { data: usersData, isLoading: usersLoading } = useUsersList(
    1, 
    100, 
    "", 
    "", 
    shouldFetchUsers ? {} : null
  );
  const users = shouldFetchUsers ? (usersData?.users || []) : [];

  React.useEffect(() => {
    if (open) {
      const allPackageNames = allApps.map((a) => a.packageName).filter(Boolean);
      setFormData({
        title: "",
        body: "",
        url: "",
        image: "",
        userIds: userId ? [userId] : [],
        sendToAll: broadcastOnly || !userId,
        selectedPackageNames: allPackageNames,
        topicType: "all_users",
        customTopic: "",
      });
      setImageFile(null);
      setImagePreview(null);
      setSearchTerm("");
      setShowUserSelector(false);
      setShowAppSelector(false);
      setShowTemplateSelector(false);
      setSelectedCategory("");
      setSelectedTemplate(null);
    }
  }, [open, userId, broadcastOnly, allApps]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageUrlChange = (e) => {
    if (selectedTemplate) {
      setSelectedTemplate(null);
    }
    setFormData((prev) => ({ ...prev, image: e.target.value }));
    setImagePreview(e.target.value);
    setImageFile(null);
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (selectedTemplate) {
        setSelectedTemplate(null);
      }
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
      setFormData((prev) => ({ ...prev, image: "" })); // Clear URL input
    }
  };

  const handleUploadImage = async () => {
    if (!imageFile) return;

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("images", imageFile);
      formData.append("folderName", "notifications");

      const response = await axiosInstance.post("upload/media", formData);
      const uploadedUrl = response?.data?.data?.urls[0];

      if (uploadedUrl) {
        setFormData((prev) => ({ ...prev, image: uploadedUrl }));
        setImagePreview(uploadedUrl);
        toast.success("Image uploaded successfully");
      } else {
        toast.error("Failed to upload image");
      }
    } catch (error) {
      console.error("Error uploading image:", error);
      toast.error("Failed to upload image");
    } finally {
      setUploadingImage(false);
    }
  };

  const toggleUserSelection = (userToToggle) => {
    setFormData((prev) => {
      const currentIds = prev.userIds || [];
      const isSelected = currentIds.includes(userToToggle._id);
      return {
        ...prev,
        userIds: isSelected
          ? currentIds.filter((id) => id !== userToToggle._id)
          : [...currentIds, userToToggle._id],
      };
    });
  };

  const handleSendToAllChange = (e) => {
    if (broadcastOnly) return; // Prevent changing if broadcast only
    const sendToAll = e.target.checked;
    setFormData((prev) => ({
      ...prev,
      sendToAll,
      userIds: sendToAll ? [] : (prev.userIds.length > 0 ? prev.userIds : []),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      toast.error("Please enter a title");
      return;
    }

    if (!formData.body.trim()) {
      toast.error("Please enter a message body");
      return;
    }

    // If image file is selected but not uploaded, upload it first
    let finalImageUrl = formData.image;
    if (imageFile && !formData.image) {
      setLoading(true);
      try {
        const uploadFormData = new FormData();
        uploadFormData.append("images", imageFile);
        uploadFormData.append("folderName", "notifications");

        const response = await axiosInstance.post("upload/media", uploadFormData);
        finalImageUrl = response?.data?.data?.urls[0];
        if (!finalImageUrl) {
          toast.error("Failed to upload image");
          setLoading(false);
          return;
        }
      } catch (error) {
        console.error("Error uploading image:", error);
        toast.error("Failed to upload image");
        setLoading(false);
        return;
      }
    }

    setLoading(true);
    try {
      const isBroadcast = broadcastOnly || formData.sendToAll || (formData.userIds && formData.userIds.length === 0);
      const packageNames = formData.selectedPackageNames?.length
        ? formData.selectedPackageNames
        : allApps.map((a) => a.packageName).filter(Boolean);

      let topicValue = "";
      if (isBroadcast) {
        topicValue = formData.topicType === "custom"
          ? formData.customTopic.trim()
          : formData.topicType;

        if (!topicValue) {
          toast.error("Please select or enter a topic");
          setLoading(false);
          return;
        }
      }

      const payload = {
        title: formData.title.trim(),
        body: formData.body.trim(),
        ...(isBroadcast ? { topic: topicValue } : { userIds: formData.userIds }),
        ...(finalImageUrl && { image: finalImageUrl }),
        ...(packageNames.length > 0 && { packageNames }),
        ...(formData.url?.trim() && { url: formData.url.trim() }),
      };

      await sendNotification(payload);
      toast.success("Notification sent successfully!");
      onSuccess?.();
    } catch (error) {
      console.error("Error sending notification:", error);
      toast.error(error?.response?.data?.message || "Failed to send notification");
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = React.useMemo(() => {
    if (!searchTerm) return users;
    const term = searchTerm.toLowerCase();
    return users.filter(
      (user) =>
        user.name?.toLowerCase().includes(term) ||
        user.email?.toLowerCase().includes(term) ||
        user._id?.toLowerCase().includes(term)
    );
  }, [users, searchTerm]);

  const selectedUsersCount = formData.userIds?.length || 0;
  const showTopicField = !userId && (broadcastOnly || formData.sendToAll || selectedUsersCount === 0);

  return (
    <Modal
      show={open}
      onHide={onClose}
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
              <Icon icon="mdi:bell-plus" className="text-white" style={{ fontSize: "20px" }} />
            </div>
            <div className="flex-grow-1">
              <h4 className="mb-0 fw-bold" style={{ color: "#2d3748", fontSize: "24px" }}>
                {userId ? "Send Notification to User" : "Send Notification"}
              </h4>
              <p className="mb-0 text-muted" style={{ fontSize: "13px" }}>
                {userId ? "Send a notification to this specific user" : broadcastOnly ? "Send notification to all users" : "Send notification to all users or select specific users"}
              </p>
            </div>
          </div>
        </div>
      </Modal.Header>

      <Modal.Body className="bg-light" style={{ padding: "28px", maxHeight: "80vh", overflowY: "auto" }}>
        <form onSubmit={handleSubmit}>
          {/* Template Selector */}
          {templates.length > 0 && (
            <div className="mb-4">
              <div className="card border" style={{ borderRadius: "12px", background: "#fff" }}>
                <div className="p-3">
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <label className="fw-semibold mb-0" style={{ fontSize: "14px", color: "#374151" }}>
                      <Icon icon="mdi:file-document-edit" className="me-2" style={{ fontSize: "18px", color: "#487FFF" }} />
                      Select from Templates (Optional)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowTemplateSelector(!showTemplateSelector)}
                      className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1"
                      style={{ borderRadius: "8px", fontSize: "13px" }}
                    >
                      <span>{showTemplateSelector ? "Hide" : "Show"} Templates</span>
                      <Icon icon={showTemplateSelector ? "mdi:chevron-up" : "mdi:chevron-down"} style={{ fontSize: "16px" }} />
                    </button>
                  </div>

                  {showTemplateSelector && (
                    <div>
                      {/* Category Dropdown */}
                      <div className="mb-3">
                        <label className="form-label small fw-semibold mb-2" style={{ fontSize: "12px", color: "#6B7280" }}>
                          Select Category <span className="text-danger">*</span>
                        </label>
                        <select
                          className="form-select border-0 shadow-sm rounded-3"
                          value={selectedCategory}
                          onChange={(e) => {
                            setSelectedCategory(e.target.value);
                            setSelectedTemplate(null);
                          }}
                          style={{
                            padding: "10px 16px",
                            fontSize: "14px",
                            background: "#ffffff",
                          }}
                        >
                          <option value="">Choose a category...</option>
                          {categories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Templates List - Only show when category is selected */}
                      {selectedCategory && (
                        <div>
                          <div className="d-flex align-items-center justify-content-between mb-2">
                            <label className="form-label small fw-semibold mb-0" style={{ fontSize: "12px", color: "#6B7280" }}>
                              Select Template
                            </label>
                            <span
                              className="badge rounded-pill"
                              style={{
                                background: "rgba(72, 127, 255, 0.12)",
                                color: "#487FFF",
                                fontSize: "11px",
                                fontWeight: 600,
                              }}
                            >
                              {filteredTemplates.length} template{filteredTemplates.length !== 1 ? "s" : ""}
                            </span>
                          </div>
                          <div style={{ maxHeight: "250px", overflowY: "auto" }}>
                            {filteredTemplates.length === 0 ? (
                              <div className="text-center py-4">
                                <div className="d-inline-flex align-items-center justify-content-center rounded-3 mb-2" style={{ width: 48, height: 48, background: "#F3F4F6" }}>
                                  <Icon icon="mdi:file-document-outline" style={{ fontSize: "24px", color: "#9CA3AF" }} />
                                </div>
                                <p className="mb-0 text-muted small">No templates found in "{selectedCategory}" category</p>
                              </div>
                            ) : (
                              <div className="d-flex flex-column gap-2">
                                {filteredTemplates.map((template) => (
                                  <div
                                    key={template._id}
                                    onClick={() => handleTemplateSelect(template)}
                                    className="p-3 rounded-2 border cursor-pointer"
                                    style={{
                                      background: selectedTemplate?._id === template._id ? "rgba(72, 127, 255, 0.05)" : "#F9FAFB",
                                      borderColor: selectedTemplate?._id === template._id ? "#487FFF" : "#E5E7EB",
                                      borderWidth: selectedTemplate?._id === template._id ? "2px" : "1px",
                                      transition: "all 0.2s ease",
                                    }}
                                    onMouseEnter={(e) => {
                                      if (selectedTemplate?._id !== template._id) {
                                        e.currentTarget.style.background = "#fff";
                                        e.currentTarget.style.borderColor = "#487FFF";
                                        e.currentTarget.style.boxShadow = "0 2px 8px rgba(72, 127, 255, 0.15)";
                                      }
                                    }}
                                    onMouseLeave={(e) => {
                                      if (selectedTemplate?._id !== template._id) {
                                        e.currentTarget.style.background = "#F9FAFB";
                                        e.currentTarget.style.borderColor = "#E5E7EB";
                                        e.currentTarget.style.boxShadow = "none";
                                      }
                                    }}
                                  >
                                    <div className="d-flex align-items-start gap-3">
                                      {template.image ? (
                                        <div
                                          className="flex-shrink-0 rounded-2 overflow-hidden"
                                          style={{
                                            width: "60px",
                                            height: "60px",
                                            background: "#E5E7EB",
                                          }}
                                        >
                                          <img
                                            src={template.image.startsWith("http") ? template.image : getImageUrl(template.image)}
                                            alt={template.title}
                                            className="w-100 h-100 object-fit-cover"
                                            onError={(e) => {
                                              e.target.style.display = "none";
                                            }}
                                          />
                                        </div>
                                      ) : (
                                        <div
                                          className="flex-shrink-0 rounded-2 d-flex align-items-center justify-content-center"
                                          style={{
                                            width: "60px",
                                            height: "60px",
                                            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)",
                                          }}
                                        >
                                          <Icon icon="mdi:file-document-outline" style={{ fontSize: "24px", color: "#8B5CF6" }} />
                                        </div>
                                      )}
                                      <div className="flex-grow-1 min-w-0">
                                        <div className="d-flex align-items-start justify-content-between gap-2 mb-1">
                                          <h6 className="mb-0 fw-bold" style={{ fontSize: "14px", color: "#1F2937" }}>
                                            {template.title}
                                          </h6>
                                          {selectedTemplate?._id === template._id ? (
                                            <Icon icon="mdi:check-circle" style={{ fontSize: "20px", color: "#10B981" }} />
                                          ) : (
                                            <Icon icon="mdi:arrow-right" style={{ fontSize: "18px", color: "#487FFF" }} />
                                          )}
                                        </div>
                                        <p className="mb-2 small text-muted" style={{ fontSize: "12px", lineHeight: 1.4 }}>
                                          {template.body?.substring(0, 80)}
                                          {template.body?.length > 80 ? "..." : ""}
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* App Selection - for broadcast / targeting (hidden when sending to a single user from user-details) */}
          {!userId && (
          <div className="mb-4">
            <div className="card border" style={{ borderRadius: "12px", background: "#fff" }}>
              <div className="p-3">
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <label className="fw-semibold mb-0" style={{ fontSize: "14px", color: "#374151" }}>
                    <Icon icon="mdi:application-multiple" className="me-2" style={{ fontSize: "18px", color: "#487FFF" }} />
                    Select Apps
                  </label>
                  {formData.selectedPackageNames?.length > 0 && (
                    <span className="badge bg-primary" style={{ fontSize: "12px" }}>
                      {formData.selectedPackageNames.length} app(s) selected
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAppSelector(!showAppSelector)}
                  className="btn btn-outline-primary w-100 d-flex align-items-center justify-content-between"
                  style={{ borderRadius: "8px", fontSize: "14px" }}
                >
                  <span>{showAppSelector ? "Hide" : "Select"} Apps</span>
                  <Icon icon={showAppSelector ? "mdi:chevron-up" : "mdi:chevron-down"} style={{ fontSize: "20px" }} />
                </button>
                {showAppSelector && (
                  <div className="mt-3" style={{ maxHeight: "280px", overflowY: "auto" }}>
                    {/* All option */}
                    <div
                      className="p-3 rounded-2 d-flex align-items-center gap-2 mb-2"
                      style={{
                        cursor: "pointer",
                        background: formData.selectedPackageNames?.length === allApps.length && allApps.length > 0
                          ? "rgba(72, 127, 255, 0.15)"
                          : "#F9FAFB",
                        border: `2px solid ${formData.selectedPackageNames?.length === allApps.length && allApps.length > 0 ? "#487FFF" : "#E5E7EB"}`,
                        transition: "all 0.2s ease",
                      }}
                      onClick={() => {
                        const allPkgs = allApps.map((a) => a.packageName).filter(Boolean);
                        setFormData((prev) => ({
                          ...prev,
                          selectedPackageNames: prev.selectedPackageNames?.length === allPkgs.length ? [] : allPkgs,
                        }));
                      }}
                      onMouseEnter={(e) => {
                        if (formData.selectedPackageNames?.length !== allApps.length) {
                          e.currentTarget.style.background = "#fff";
                          e.currentTarget.style.borderColor = "#487FFF";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (formData.selectedPackageNames?.length !== allApps.length) {
                          e.currentTarget.style.background = "#F9FAFB";
                          e.currentTarget.style.borderColor = "#E5E7EB";
                        }
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={formData.selectedPackageNames?.length === allApps.length && allApps.length > 0}
                        onChange={() => {}}
                        style={{ cursor: "pointer", width: "18px", height: "18px" }}
                      />
                      <Icon icon="mdi:apps" style={{ fontSize: "20px", color: "#487FFF" }} />
                      <span className="fw-bold" style={{ fontSize: "14px", color: "#1F2937" }}>
                        All Apps
                      </span>
                      {formData.selectedPackageNames?.length === allApps.length && allApps.length > 0 && (
                        <Icon icon="mdi:check-circle" style={{ fontSize: "20px", color: "#10B981", marginLeft: "auto" }} />
                      )}
                    </div>
                    {/* Individual apps */}
                    {allApps.map((app) => {
                      const isChecked = formData.selectedPackageNames?.includes(app.packageName);
                      return (
                        <div
                          key={app._id}
                          onClick={() => {
                            setFormData((prev) => {
                              const current = prev.selectedPackageNames || [];
                              const next = isChecked
                                ? current.filter((p) => p !== app.packageName)
                                : [...current, app.packageName];
                              return { ...prev, selectedPackageNames: next };
                            });
                          }}
                          className="p-2 rounded-2 d-flex align-items-center gap-2 mb-1"
                          style={{
                            cursor: "pointer",
                            background: isChecked ? "rgba(72, 127, 255, 0.1)" : "#F9FAFB",
                            border: `1px solid ${isChecked ? "#487FFF" : "#E5E7EB"}`,
                            transition: "all 0.2s ease",
                          }}
                          onMouseEnter={(e) => {
                            if (!isChecked) {
                              e.currentTarget.style.background = "#fff";
                              e.currentTarget.style.borderColor = "#487FFF";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isChecked) {
                              e.currentTarget.style.background = "#F9FAFB";
                              e.currentTarget.style.borderColor = "#E5E7EB";
                            }
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}}
                            style={{ cursor: "pointer", width: "18px", height: "18px" }}
                          />
                          {app.image ? (
                            <img
                              src={resolveAppIconSrc(app.image, getImageUrl)}
                              alt=""
                              className="rounded"
                              style={{ width: "28px", height: "28px", objectFit: "cover" }}
                              {...appIconImgProps}
                            />
                          ) : (
                            <div
                              className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold"
                              style={{ width: "28px", height: "28px", fontSize: "11px", background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)" }}
                            >
                              {(app.name || "?")[0]}
                            </div>
                          )}
                          <div className="flex-grow-1 min-w-0">
                            <div className="fw-medium small" style={{ color: "#1F2937" }}>{app.name || "—"}</div>
                            <div className="text-muted" style={{ fontSize: "11px" }}>{app.packageName}</div>
                          </div>
                          {isChecked && <Icon icon="mdi:check-circle" style={{ fontSize: "18px", color: "#10B981" }} />}
                        </div>
                      );
                    })}
                    {allApps.length === 0 && (
                      <div className="text-center py-3 text-muted small">No apps available</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
          )}

          {/* Topic — broadcast only */}
          {showTopicField && (
            <div className="mb-4">
              <div className="card border" style={{ borderRadius: "12px", background: "#fff" }}>
                <div className="p-3">
                  <label className="fw-semibold mb-3 d-flex align-items-center gap-2" style={{ fontSize: "14px", color: "#374151" }}>
                    <Icon icon="mdi:tag-multiple" style={{ fontSize: "18px", color: "#487FFF" }} />
                    Topic <span className="text-danger">*</span>
                  </label>
                  <select
                    className="form-select border-0 shadow-sm rounded-3"
                    value={formData.topicType}
                    onChange={(e) => setFormData((prev) => ({ ...prev, topicType: e.target.value }))}
                    style={{
                      padding: "12px 16px",
                      fontSize: "14px",
                      background: "#ffffff",
                    }}
                  >
                    {PREDEFINED_TOPICS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                    <option value="custom">Custom (manual entry)</option>
                  </select>

                  {formData.topicType === "custom" && (
                    <div className="mt-3">
                      <input
                        type="text"
                        className="form-control border-0 shadow-sm rounded-3"
                        placeholder="Enter custom topic name"
                        value={formData.customTopic}
                        onChange={(e) => setFormData((prev) => ({ ...prev, customTopic: e.target.value }))}
                        style={{
                          padding: "12px 16px",
                          fontSize: "14px",
                          background: "#ffffff",
                        }}
                      />
                      <small className="text-muted d-block mt-2" style={{ fontSize: "12px" }}>
                        Enter any FCM topic name manually.
                      </small>
                    </div>
                  )}

                  {formData.topicType !== "custom" && (
                    <small className="text-muted d-block mt-2" style={{ fontSize: "12px" }}>
                      Notification will be sent to the <strong>{formData.topicType}</strong> topic.
                    </small>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Send To All / Specific Users */}
          {!userId && !broadcastOnly && (
            <div className="mb-4">
              <div className="form-check form-switch mb-3">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="sendToAll"
                  checked={formData.sendToAll}
                  onChange={handleSendToAllChange}
                  style={{ width: "48px", height: "24px", cursor: "pointer" }}
                />
                <label className="form-check-label fw-semibold ms-2" htmlFor="sendToAll" style={{ cursor: "pointer", fontSize: "15px" }}>
                  Send to All Users (Broadcast)
                </label>
              </div>

              {!formData.sendToAll && (
                <div className="card border" style={{ borderRadius: "12px", background: "#fff" }}>
                  <div className="p-3">
                    <div className="d-flex align-items-center justify-content-between mb-3">
                      <label className="fw-semibold mb-0" style={{ fontSize: "14px", color: "#374151" }}>
                        Select Users
                      </label>
                      {selectedUsersCount > 0 && (
                        <span className="badge bg-primary" style={{ fontSize: "12px" }}>
                          {selectedUsersCount} selected
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowUserSelector(!showUserSelector)}
                      className="btn btn-outline-primary w-100 d-flex align-items-center justify-content-between"
                      style={{ borderRadius: "8px", fontSize: "14px" }}
                    >
                      <span>{showUserSelector ? "Hide" : "Select"} Users</span>
                      <Icon icon={showUserSelector ? "mdi:chevron-up" : "mdi:chevron-down"} style={{ fontSize: "20px" }} />
                    </button>

                    {showUserSelector && (
                      <div className="mt-3" style={{ maxHeight: "300px", overflowY: "auto" }}>
                        {/* Search */}
                        <div className="mb-3">
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Search users..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{ borderRadius: "8px", fontSize: "14px" }}
                          />
                        </div>

                        {/* Users List */}
                        {usersLoading ? (
                          <div className="text-center py-3">
                            <div className="spinner-border spinner-border-sm text-primary" />
                          </div>
                        ) : filteredUsers.length === 0 ? (
                          <div className="text-center py-3 text-muted small">No users found</div>
                        ) : (
                          <div className="d-flex flex-column gap-2">
                            {filteredUsers.map((user) => {
                              const isSelected = formData.userIds?.includes(user._id);
                              return (
                                <div
                                  key={user._id}
                                  onClick={() => toggleUserSelection(user)}
                                  className="p-2 rounded-2 d-flex align-items-center gap-2"
                                  style={{
                                    cursor: "pointer",
                                    background: isSelected ? "rgba(72, 127, 255, 0.1)" : "#F9FAFB",
                                    border: `1px solid ${isSelected ? "#487FFF" : "#E5E7EB"}`,
                                    transition: "all 0.2s ease",
                                  }}
                                  onMouseEnter={(e) => {
                                    if (!isSelected) {
                                      e.currentTarget.style.background = "#fff";
                                      e.currentTarget.style.borderColor = "#487FFF";
                                    }
                                  }}
                                  onMouseLeave={(e) => {
                                    if (!isSelected) {
                                      e.currentTarget.style.background = "#F9FAFB";
                                      e.currentTarget.style.borderColor = "#E5E7EB";
                                    }
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => toggleUserSelection(user)}
                                    style={{ cursor: "pointer" }}
                                  />
                                  <div className="flex-grow-1 min-w-0">
                                    <div className="fw-medium small" style={{ color: "#1F2937" }}>
                                      {user.name || user.email || "User"}
                                    </div>
                                    <div className="text-muted" style={{ fontSize: "12px" }}>
                                      {user.email || user._id}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Title */}
          <div className="mb-4">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <label htmlFor="title" className="form-label fw-semibold mb-0" style={{ fontSize: "14px", color: "#374151" }}>
                Title <span className="text-danger">*</span>
              </label>
              {selectedTemplate && (
                <span
                  className="badge rounded-pill d-flex align-items-center gap-1"
                  style={{
                    background: "rgba(16, 185, 129, 0.12)",
                    color: "#047857",
                    fontSize: "11px",
                    fontWeight: 600,
                  }}
                >
                  <Icon icon="mdi:check-circle" style={{ fontSize: "12px" }} />
                  From Template
                </span>
              )}
            </div>
            <input
              type="text"
              id="title"
              name="title"
              className="form-control"
              value={formData.title}
              onChange={handleManualEdit}
              placeholder="Enter notification title"
              required
              style={{
                borderRadius: "8px",
                fontSize: "14px",
                borderColor: selectedTemplate ? "#10B981" : undefined,
              }}
            />
          </div>

          {/* Body */}
          <div className="mb-4">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <label htmlFor="body" className="form-label fw-semibold mb-0" style={{ fontSize: "14px", color: "#374151" }}>
                Message <span className="text-danger">*</span>
              </label>
              {selectedTemplate && (
                <span
                  className="badge rounded-pill d-flex align-items-center gap-1"
                  style={{
                    background: "rgba(16, 185, 129, 0.12)",
                    color: "#047857",
                    fontSize: "11px",
                    fontWeight: 600,
                  }}
                >
                  <Icon icon="mdi:check-circle" style={{ fontSize: "12px" }} />
                  From Template
                </span>
              )}
            </div>
            <textarea
              id="body"
              name="body"
              className="form-control"
              value={formData.body}
              onChange={handleManualEdit}
              placeholder="Enter notification message"
              rows={4}
              required
              style={{
                borderRadius: "8px",
                fontSize: "14px",
                borderColor: selectedTemplate ? "#10B981" : undefined,
              }}
            />
          </div>

          {/* Link / URL (Optional) */}
          <div className="mb-4">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <label htmlFor="url" className="form-label fw-semibold mb-0" style={{ fontSize: "14px", color: "#374151" }}>
                Link / URL <span className="text-muted small">(Optional)</span>
              </label>
              {selectedTemplate && formData.url && (
                <span
                  className="badge rounded-pill d-flex align-items-center gap-1"
                  style={{
                    background: "rgba(16, 185, 129, 0.12)",
                    color: "#047857",
                    fontSize: "11px",
                    fontWeight: 600,
                  }}
                >
                  <Icon icon="mdi:check-circle" style={{ fontSize: "12px" }} />
                  From Template
                </span>
              )}
            </div>
            <input
              type="url"
              id="url"
              name="url"
              className="form-control"
              value={formData.url}
              onChange={handleManualEdit}
              placeholder="https://example.com/page or deep link"
              style={{
                borderRadius: "8px",
                fontSize: "14px",
                borderColor: selectedTemplate && formData.url ? "#10B981" : undefined,
              }}
            />
            <small className="text-muted d-block mt-1" style={{ fontSize: "12px" }}>
              When users tap the notification, they can be taken to this URL.
            </small>
          </div>

          {/* Image */}
          <div className="mb-4">
            <label className="form-label fw-semibold" style={{ fontSize: "14px", color: "#374151" }}>
              Image (Optional)
            </label>

            {/* Image URL Input */}
            <div className="mb-3">
              <input
                type="url"
                className="form-control"
                value={formData.image}
                onChange={handleImageUrlChange}
                placeholder="Enter image URL"
                disabled={!!imageFile}
                style={{ borderRadius: "8px", fontSize: "14px" }}
              />
              <small className="text-muted d-block mt-1" style={{ fontSize: "12px" }}>
                Or upload an image below
              </small>
            </div>

            {/* Image Upload */}
            <div className="d-flex flex-column gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                style={{ display: "none" }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn btn-outline-secondary d-flex align-items-center justify-content-center gap-2"
                style={{ borderRadius: "8px", fontSize: "14px" }}
                disabled={uploadingImage || loading}
              >
                <Icon icon="mdi:image-plus" style={{ fontSize: "18px" }} />
                {imageFile ? "Change Image" : "Upload Image"}
              </button>

              {imageFile && !formData.image && (
                <button
                  type="button"
                  onClick={handleUploadImage}
                  className="btn btn-primary d-flex align-items-center justify-content-center gap-2"
                  style={{ borderRadius: "8px", fontSize: "14px" }}
                  disabled={uploadingImage || loading}
                >
                  {uploadingImage ? (
                    <>
                      <div className="spinner-border spinner-border-sm" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Icon icon="mdi:cloud-upload" style={{ fontSize: "18px" }} />
                      Upload Image
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Image Preview */}
            {imagePreview && (
              <div className="mt-3">
                <div
                  className="rounded-3 overflow-hidden border"
                  style={{
                    width: "100%",
                    maxWidth: "300px",
                    height: "200px",
                    background: "#F3F4F6",
                  }}
                >
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="w-100 h-100 object-fit-cover"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Submit Button */}
          <div className="d-flex gap-2 justify-content-end mt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-light"
              style={{ borderRadius: "8px", fontSize: "14px" }}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary d-flex align-items-center gap-2"
              style={{
                borderRadius: "8px",
                fontSize: "14px",
                background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                border: "none",
              }}
              disabled={loading || uploadingImage}
            >
              {loading ? (
                <>
                  <div className="spinner-border spinner-border-sm" />
                  Sending...
                </>
              ) : (
                <>
                  <Icon icon="mdi:send" style={{ fontSize: "18px" }} />
                  Send Notification
                </>
              )}
            </button>
          </div>
        </form>
      </Modal.Body>
    </Modal>
  );
};

export default SendNotificationModal;
