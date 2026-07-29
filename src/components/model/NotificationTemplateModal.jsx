"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Modal } from "react-bootstrap";
import { Icon } from "@iconify/react";
import toast from "react-hot-toast";
import axiosInstance from "@/axiosInstance/axiosInstance";
import { addNotificationTemplate, updateNotificationTemplate, getNotificationTemplates } from "@/services/notificationTemplateApi";
import useSWR from "swr";

const NotificationTemplateModal = ({ open, setOpen, template, onSuccess }) => {
  const [data, setData] = useState({
    title: "",
    body: "",
    url: "",
    image: "",
    category: "",
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageInputMethod, setImageInputMethod] = useState("url"); // "url" or "upload"
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const fileInputRef = React.useRef(null);
  const categoryInputRef = React.useRef(null);

  // Fetch existing templates to get unique categories
  const { data: templates = [] } = useSWR(
    open ? "notification-templates-for-categories" : null,
    getNotificationTemplates,
    { revalidateOnFocus: false }
  );

  // Get unique categories from existing templates
  const existingCategories = useMemo(() => {
    const categories = new Set();
    templates.forEach((t) => {
      if (t.category && t.category.trim()) {
        categories.add(t.category);
      }
    });
    return Array.from(categories).sort();
  }, [templates]);

  // Filter categories based on search
  const filteredCategories = useMemo(() => {
    if (!categorySearch.trim()) return existingCategories;
    const search = categorySearch.toLowerCase();
    return existingCategories.filter((cat) => cat.toLowerCase().includes(search));
  }, [existingCategories, categorySearch]);

  useEffect(() => {
    if (open) {
      if (template) {
        setData({
          title: template.title || "",
          body: template.body || "",
          url: template.url || "",
          image: template.image || "",
          category: template.category || "",
        });
        setImagePreview(template.image || null);
        setImageInputMethod(template.image ? (template.image.startsWith("http") ? "url" : "upload") : "url");
      } else {
        setData({
          title: "",
          body: "",
          url: "",
          image: "",
          category: "",
        });
        setImagePreview(null);
        setImageFile(null);
        setImageInputMethod("url");
      }
      setCategorySearch("");
      setCategoryDropdownOpen(false);
      setErrors({});
    }
  }, [open, template]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleImageFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image size should be less than 5MB");
        return;
      }
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImageUrlChange = (e) => {
    const url = e.target.value;
    setData((prev) => ({ ...prev, image: url }));
    if (url) {
      setImagePreview(url);
    } else {
      setImagePreview(null);
    }
  };

  const validateForm = () => {
    let errors = {};
    let formIsValid = true;

    if (!data.title.trim()) {
      formIsValid = false;
      errors["title"] = "Please enter template title";
    }

    if (!data.body.trim()) {
      formIsValid = false;
      errors["body"] = "Please enter template body";
    }

    if (!data.category || !data.category.trim()) {
      formIsValid = false;
      errors["category"] = "Please enter a category";
    }

    if (imageInputMethod === "upload" && !imageFile && !data.image) {
      formIsValid = false;
      errors["image"] = "Please upload an image or enter image URL";
    }

    setErrors(errors);
    return formIsValid;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    try {
      let finalImageUrl = data.image;

      // Upload image if file is selected
      if (imageInputMethod === "upload" && imageFile) {
        setUploadingImage(true);
        try {
          const uploadFormData = new FormData();
          uploadFormData.append("images", imageFile);
          uploadFormData.append("folderName", "notification-templates");

          const response = await axiosInstance.post("upload/media", uploadFormData);
          finalImageUrl = response?.data?.data?.urls[0];
          if (!finalImageUrl) {
            toast.error("Failed to upload image");
            setLoading(false);
            setUploadingImage(false);
            return;
          }
        } catch (error) {
          console.error("Error uploading image:", error);
          toast.error("Failed to upload image");
          setLoading(false);
          setUploadingImage(false);
          return;
        } finally {
          setUploadingImage(false);
        }
      }

      const payload = {
        title: data.title.trim(),
        body: data.body.trim(),
        category: data.category.trim(),
        ...(finalImageUrl && { image: finalImageUrl }),
        ...(data.url?.trim() && { url: data.url.trim() }),
      };

      if (template) {
        await updateNotificationTemplate(template._id, payload);
        toast.success("Template updated successfully");
      } else {
        await addNotificationTemplate(payload);
        toast.success("Template created successfully");
      }

      onSuccess?.();
      handleClose();
    } catch (error) {
      console.error("Error saving template:", error);
      toast.error(error?.response?.data?.message || "Failed to save template");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setOpen(false);
    setData({
      title: "",
      body: "",
      url: "",
      image: "",
      category: "",
    });
    setImageFile(null);
    setImagePreview(null);
    setImageInputMethod("url");
    setErrors({});
  };

  return (
    <Modal
      show={open}
      onHide={handleClose}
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
              <Icon icon="mdi:file-document-edit" className="text-white" style={{ fontSize: "20px" }} />
            </div>
            <div className="flex-grow-1">
              <h4 className="mb-0 fw-bold" style={{ color: "#2d3748", fontSize: "24px" }}>
                {template ? "Edit Template" : "Create Notification Template"}
              </h4>
              <p className="mb-0 text-muted" style={{ fontSize: "13px" }}>
                {template ? "Update template details" : "Create a reusable notification template"}
              </p>
            </div>
          </div>
        </div>
      </Modal.Header>

      <Modal.Body className="bg-light" style={{ padding: "28px", maxHeight: "70vh", overflowY: "auto" }}>
        <form onSubmit={handleSubmit}>
          {/* Title */}
          <div className="mb-4">
            <label className="form-label fw-bold text-dark mb-2" style={{ fontSize: "14px" }}>
              Title <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="form-control border-0 shadow-sm rounded-3"
              name="title"
              placeholder="Enter notification title"
              value={data.title}
              onChange={handleChange}
              style={{
                padding: "12px 16px",
                fontSize: "14px",
                background: "#ffffff",
              }}
            />
            {errors.title && (
              <span className="text-danger small mt-1 d-block">{errors.title}</span>
            )}
          </div>

          {/* Body */}
          <div className="mb-4">
            <label className="form-label fw-bold text-dark mb-2" style={{ fontSize: "14px" }}>
              Body/Message <span className="text-danger">*</span>
            </label>
            <textarea
              className="form-control border-0 shadow-sm rounded-3"
              name="body"
              placeholder="Enter notification message"
              value={data.body}
              onChange={handleChange}
              rows={4}
              style={{
                padding: "12px 16px",
                fontSize: "14px",
                background: "#ffffff",
                resize: "vertical",
              }}
            />
            {errors.body && (
              <span className="text-danger small mt-1 d-block">{errors.body}</span>
            )}
          </div>

          {/* Link / URL (Optional) */}
          <div className="mb-4">
            <label className="form-label fw-bold text-dark mb-2" style={{ fontSize: "14px" }}>
              Link / URL <span className="text-muted small">(Optional)</span>
            </label>
            <input
              type="url"
              className="form-control border-0 shadow-sm rounded-3"
              name="url"
              placeholder="https://example.com/page or deep link"
              value={data.url}
              onChange={handleChange}
              style={{
                padding: "12px 16px",
                fontSize: "14px",
                background: "#ffffff",
              }}
            />
            <small className="text-muted d-block mt-1" style={{ fontSize: "12px" }}>
              When users tap the notification, they can be taken to this URL (e.g. in-app screen or web page).
            </small>
          </div>

          {/* Category */}
          <div className="mb-4">
            <label className="form-label fw-bold text-dark mb-2" style={{ fontSize: "14px" }}>
              Category <span className="text-danger">*</span>
            </label>
            <div className="position-relative">
              <div className="d-flex gap-2">
                <div className="flex-grow-1 position-relative">
                  <input
                    ref={categoryInputRef}
                    type="text"
                    className="form-control border-0 shadow-sm rounded-3"
                    name="category"
                    placeholder="Enter category (e.g., New User, Old User, Plan)"
                    value={data.category}
                    onChange={(e) => {
                      handleChange(e);
                      setCategorySearch(e.target.value);
                      setCategoryDropdownOpen(true);
                    }}
                    onFocus={() => {
                      if (existingCategories.length > 0) {
                        setCategoryDropdownOpen(true);
                      }
                    }}
                    style={{
                      padding: "12px 16px",
                      fontSize: "14px",
                      background: "#ffffff",
                    }}
                  />
                  {categoryDropdownOpen && filteredCategories.length > 0 && (
                    <div
                      className="position-absolute w-100 mt-1 border rounded-3 shadow-lg bg-white category-dropdown"
                      style={{
                        zIndex: 1000,
                        maxHeight: "200px",
                        overflowY: "auto",
                        top: "100%",
                      }}
                    >
                      {filteredCategories.map((cat) => (
                        <div
                          key={cat}
                          onClick={() => {
                            setData((prev) => ({ ...prev, category: cat }));
                            setCategorySearch("");
                            setCategoryDropdownOpen(false);
                            if (errors.category) {
                              setErrors((prev) => ({ ...prev, category: "" }));
                            }
                          }}
                          className="p-3 cursor-pointer"
                          style={{
                            borderBottom: "1px solid #E5E7EB",
                            transition: "all 0.2s ease",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = "#F3F4F6";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = "#fff";
                          }}
                        >
                          <div className="d-flex align-items-center gap-2">
                            <Icon icon="mdi:tag" style={{ fontSize: "18px", color: "#487FFF" }} />
                            <span className="fw-medium" style={{ fontSize: "14px", color: "#1F2937" }}>
                              {cat}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {data.category && (
                  <button
                    type="button"
                    onClick={() => {
                      setData((prev) => ({ ...prev, category: "" }));
                      setCategorySearch("");
                      setCategoryDropdownOpen(false);
                    }}
                    className="btn btn-outline-secondary d-flex align-items-center justify-content-center"
                    style={{
                      borderRadius: "12px",
                      padding: "12px 16px",
                      minWidth: "48px",
                    }}
                    title="Clear category"
                  >
                    <Icon icon="mdi:close" style={{ fontSize: "18px" }} />
                  </button>
                )}
              </div>
              {existingCategories.length > 0 && (
                <small className="text-muted d-block mt-2" style={{ fontSize: "12px" }}>
                  <Icon icon="mdi:information" className="me-1" style={{ fontSize: "14px" }} />
                  Existing categories: {existingCategories.slice(0, 5).join(", ")}
                  {existingCategories.length > 5 && ` +${existingCategories.length - 5} more`}
                </small>
              )}
            </div>
            {errors.category && (
              <span className="text-danger small mt-1 d-block">{errors.category}</span>
            )}
          </div>

          {/* Image Input Method Toggle */}
          <div className="mb-3">
            <label className="form-label fw-bold text-dark mb-2" style={{ fontSize: "14px" }}>
              Image <span className="text-muted small">(Optional)</span>
            </label>
            <div className="d-flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => {
                  setImageInputMethod("url");
                  setImageFile(null);
                  if (!data.image) setImagePreview(null);
                }}
                className={`btn flex-grow-1 ${imageInputMethod === "url" ? "btn-primary" : "btn-outline-primary"}`}
                style={{
                  borderRadius: "8px",
                  padding: "10px 16px",
                  fontSize: "14px",
                  fontWeight: 600,
                }}
              >
                <Icon icon="mdi:link" className="me-2" style={{ fontSize: "18px" }} />
                Enter URL
              </button>
              <button
                type="button"
                onClick={() => {
                  setImageInputMethod("upload");
                  setData((prev) => ({ ...prev, image: "" }));
                  if (!imageFile) setImagePreview(null);
                }}
                className={`btn flex-grow-1 ${imageInputMethod === "upload" ? "btn-primary" : "btn-outline-primary"}`}
                style={{
                  borderRadius: "8px",
                  padding: "10px 16px",
                  fontSize: "14px",
                  fontWeight: 600,
                }}
              >
                <Icon icon="mdi:upload" className="me-2" style={{ fontSize: "18px" }} />
                Upload Image
              </button>
            </div>

            {/* URL Input */}
            {imageInputMethod === "url" && (
              <div>
                <input
                  type="url"
                  className="form-control border-0 shadow-sm rounded-3"
                  placeholder="https://example.com/image.jpg"
                  value={data.image}
                  onChange={handleImageUrlChange}
                  style={{
                    padding: "12px 16px",
                    fontSize: "14px",
                    background: "#ffffff",
                  }}
                />
              </div>
            )}

            {/* Upload Input */}
            {imageInputMethod === "upload" && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="d-none"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn btn-outline-primary w-100 d-flex align-items-center justify-content-center gap-2"
                  style={{
                    borderRadius: "8px",
                    padding: "12px 16px",
                    fontSize: "14px",
                    fontWeight: 600,
                  }}
                >
                  <Icon icon="mdi:image-plus" style={{ fontSize: "20px" }} />
                  {imageFile ? "Change Image" : "Choose Image"}
                </button>
                {imageFile && (
                  <p className="small text-muted mt-2 mb-0">
                    Selected: {imageFile.name}
                  </p>
                )}
              </div>
            )}

            {/* Image Preview */}
            {imagePreview && (
              <div className="mt-3">
                <div
                  className="rounded-3 overflow-hidden border shadow-sm"
                  style={{
                    maxWidth: "300px",
                    maxHeight: "200px",
                    background: "#F3F4F6",
                  }}
                >
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="w-100 h-100 object-fit-cover"
                    style={{ maxHeight: "200px" }}
                    onError={(e) => {
                      e.target.style.display = "none";
                      e.target.parentElement.innerHTML = '<div class="p-4 text-center text-muted">Invalid image URL</div>';
                    }}
                  />
                </div>
              </div>
            )}

            {errors.image && (
              <span className="text-danger small mt-1 d-block">{errors.image}</span>
            )}
          </div>
        </form>
      </Modal.Body>

      <Modal.Footer className="border-0 pt-0" style={{ padding: "20px 28px", background: "#f8f9fa" }}>
        <button
          type="button"
          onClick={handleClose}
          className="btn border-0 rounded-3 px-4 py-2 fw-semibold"
          style={{
            background: "#ffffff",
            color: "#6c757d",
            minWidth: "120px",
            transition: "all 0.2s ease",
          }}
          disabled={loading}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="btn border-0 rounded-3 px-4 py-2 fw-semibold text-white"
          disabled={loading || uploadingImage}
          style={{
            background: loading || uploadingImage ? "#9ca3af" : "linear-gradient(135deg, #487FFF, #23D58F)",
            minWidth: "120px",
            transition: "all 0.2s ease",
            boxShadow: loading || uploadingImage ? "none" : "0 4px 12px rgba(72,127,255,0.3)",
          }}
        >
          {loading || uploadingImage ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" />
              {uploadingImage ? "Uploading..." : template ? "Updating..." : "Creating..."}
            </>
          ) : (
            <>
              <Icon icon={template ? "mdi:content-save" : "mdi:plus"} className="me-2" style={{ fontSize: "18px" }} />
              {template ? "Update Template" : "Create Template"}
            </>
          )}
        </button>
      </Modal.Footer>
    </Modal>
  );
};

export default NotificationTemplateModal;
