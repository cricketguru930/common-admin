"use client";

import React, { useEffect, useState, useRef } from "react";
import { Modal } from "react-bootstrap";
import { Icon } from "@iconify/react";
import toast from "react-hot-toast";
import axiosInstance from "@/axiosInstance/axiosInstance";
import { addBanner, updateBanner } from "@/services/bannerApi";
import { getImageUrl } from "@/lib/imageUtils";

const BannerModal = ({ open, setOpen, banner, onSuccess }) => {
  const [data, setData] = useState({
    title: "",
    subtitle: "",
    imageUrl: "",
    order: 0,
    isEnable: true,
    playStoreUrl: "",
  });
  const [loading, setLoading] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageInputMethod, setImageInputMethod] = useState("url");
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (open) {
      if (banner) {
        setData({
          title: banner.title || "",
          subtitle: banner.subtitle || "",
          imageUrl: banner.imageUrl || "",
          order: banner.order ?? 0,
          isEnable: banner.isEnable !== false,
          playStoreUrl: banner.playStoreUrl || "",
        });
        setImagePreview(banner.imageUrl ? getImageUrl(banner.imageUrl) : null);
        setImageInputMethod(
          banner.imageUrl
            ? banner.imageUrl.startsWith("http")
              ? "url"
              : "upload"
            : "url"
        );
      } else {
        setData({
          title: "",
          subtitle: "",
          imageUrl: "",
          order: 0,
          isEnable: true,
          playStoreUrl: "",
        });
        setImagePreview(null);
        setImageInputMethod("url");
      }
      setImageFile(null);
    }
  }, [open, banner]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleImageFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image size should be less than 10MB");
      return;
    }

    setImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleImageUrlChange = (e) => {
    const url = e.target.value;
    setData((prev) => ({ ...prev, imageUrl: url }));
    setImagePreview(url ? url : null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      let finalImageUrl = data.imageUrl?.trim() || "";

      if (imageInputMethod === "upload" && imageFile) {
        setUploadingImage(true);
        try {
          const uploadFormData = new FormData();
          uploadFormData.append("images", imageFile);
          uploadFormData.append("folderName", "banner");

          const response = await axiosInstance.post("upload/media", uploadFormData);
          finalImageUrl = response?.data?.data?.urls?.[0] || "";
          if (!finalImageUrl) {
            toast.error("Failed to upload image");
            return;
          }
        } catch (error) {
          console.error("Error uploading image:", error);
          toast.error("Failed to upload image");
          return;
        } finally {
          setUploadingImage(false);
        }
      } else if (imageInputMethod === "upload" && !imageFile && banner?.imageUrl) {
        finalImageUrl = banner.imageUrl;
      }

      const payload = {
        ...(data.title?.trim() && { title: data.title.trim() }),
        ...(data.subtitle?.trim() && { subtitle: data.subtitle.trim() }),
        ...(finalImageUrl && { imageUrl: finalImageUrl }),
        order: Number(data.order) || 0,
        isEnable: data.isEnable,
        ...(data.playStoreUrl?.trim() && { playStoreUrl: data.playStoreUrl.trim() }),
      };

      if (banner) {
        await updateBanner(banner._id, payload);
        toast.success("Banner updated successfully");
      } else {
        await addBanner(payload);
        toast.success("Banner added successfully");
      }

      setOpen(false);
      onSuccess?.();
    } catch (error) {
      console.error("Error saving banner:", error);
      toast.error(error?.response?.data?.message || "Failed to save banner");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal show={open} onHide={() => setOpen(false)} centered size="lg" className="modern-modal">
      <Modal.Header
        closeButton
        className="border-0 pb-0"
        style={{
          background: "linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)",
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
              <Icon icon="mdi:image-area" className="text-white" style={{ fontSize: "20px" }} />
            </div>
            <div className="flex-grow-1">
              <h4 className="mb-0 fw-bold" style={{ color: "#2d3748", fontSize: "24px" }}>
                {banner ? "Edit Banner" : "Add Banner"}
              </h4>
              <p className="mb-0 text-muted" style={{ fontSize: "13px" }}>
                {banner ? "Update banner details" : "Create a new app banner"}
              </p>
            </div>
          </div>
        </div>
      </Modal.Header>

      <Modal.Body className="bg-light" style={{ padding: "28px", maxHeight: "70vh", overflowY: "auto" }}>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: "0.9375rem" }}>
              Title
            </label>
            <input
              type="text"
              className="form-control"
              name="title"
              placeholder="AI Face Swap Studio"
              value={data.title}
              onChange={handleChange}
              style={{ borderRadius: "10px", border: "1px solid #E5E7EB", height: "48px" }}
            />
          </div>

          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: "0.9375rem" }}>
              Subtitle
            </label>
            <textarea
              className="form-control"
              name="subtitle"
              placeholder="Create AI Kiss Videos, Video Face Swap & Photo Face Swap."
              value={data.subtitle}
              onChange={handleChange}
              rows={3}
              style={{ borderRadius: "10px", border: "1px solid #E5E7EB", resize: "vertical" }}
            />
          </div>

          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: "0.9375rem" }}>
              Banner Image
            </label>
            <div className="d-flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => {
                  setImageInputMethod("url");
                  setImageFile(null);
                  if (!data.imageUrl) setImagePreview(null);
                }}
                className={`btn flex-grow-1 ${imageInputMethod === "url" ? "btn-primary" : "btn-outline-primary"}`}
                style={{ borderRadius: "8px", padding: "10px 16px", fontWeight: 600 }}
              >
                <Icon icon="mdi:link" className="me-2" style={{ fontSize: "18px" }} />
                Direct URL
              </button>
              <button
                type="button"
                onClick={() => {
                  setImageInputMethod("upload");
                  setData((prev) => ({ ...prev, imageUrl: "" }));
                  if (!imageFile) setImagePreview(banner?.imageUrl ? getImageUrl(banner.imageUrl) : null);
                }}
                className={`btn flex-grow-1 ${imageInputMethod === "upload" ? "btn-primary" : "btn-outline-primary"}`}
                style={{ borderRadius: "8px", padding: "10px 16px", fontWeight: 600 }}
              >
                <Icon icon="mdi:upload" className="me-2" style={{ fontSize: "18px" }} />
                Upload Image
              </button>
            </div>

            {imageInputMethod === "url" && (
              <input
                type="url"
                className="form-control"
                placeholder="https://example.com/banner.gif"
                value={data.imageUrl}
                onChange={handleImageUrlChange}
                style={{ borderRadius: "10px", border: "1px solid #E5E7EB", height: "48px" }}
              />
            )}

            {imageInputMethod === "upload" && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.gif"
                  onChange={handleImageFileChange}
                  className="d-none"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn btn-outline-primary w-100 d-flex align-items-center justify-content-center gap-2"
                  style={{ borderRadius: "8px", padding: "12px 16px", fontWeight: 600 }}
                >
                  <Icon icon="mdi:image-plus" style={{ fontSize: "20px" }} />
                  {imageFile ? "Change Image" : "Choose Image"}
                </button>
                {imageFile && (
                  <p className="small text-muted mt-2 mb-0">Selected: {imageFile.name}</p>
                )}
                {!imageFile && banner?.imageUrl && (
                  <p className="small text-muted mt-2 mb-0">Current image will be kept if you don&apos;t upload a new one.</p>
                )}
              </div>
            )}

            {imagePreview && (
              <div className="mt-3">
                <div
                  className="rounded-3 overflow-hidden border shadow-sm"
                  style={{ maxWidth: "100%", maxHeight: "200px", background: "#F3F4F6" }}
                >
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="w-100 object-fit-cover"
                    style={{ maxHeight: "200px" }}
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: "0.9375rem" }}>
              Order
            </label>
            <input
              type="number"
              className="form-control"
              name="order"
              min="0"
              value={data.order}
              onChange={handleChange}
              style={{ borderRadius: "10px", border: "1px solid #E5E7EB", height: "48px" }}
            />
          </div>

          <div className="mb-4">
            <div
              className="form-check form-switch p-3 rounded-3"
              style={{ background: "#fff", border: "1px solid #E5E7EB" }}
            >
              <input
                className="form-check-input"
                type="checkbox"
                role="switch"
                id="bannerIsEnable"
                name="isEnable"
                checked={data.isEnable}
                onChange={handleChange}
              />
              <label className="form-check-label fw-semibold ms-2" htmlFor="bannerIsEnable">
                {data.isEnable ? "Enabled (visible to users)" : "Disabled (hidden from users)"}
              </label>
            </div>
          </div>

          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: "0.9375rem" }}>
              Play Store URL
            </label>
            <input
              type="url"
              className="form-control"
              name="playStoreUrl"
              placeholder="https://play.google.com/store/apps/details?id=..."
              value={data.playStoreUrl}
              onChange={handleChange}
              style={{ borderRadius: "10px", border: "1px solid #E5E7EB", height: "48px" }}
            />
          </div>

          <div className="d-flex gap-2 justify-content-end">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn btn-light"
              style={{ borderRadius: "10px", padding: "10px 24px", fontWeight: 600, border: "1px solid #E5E7EB" }}
              disabled={loading || uploadingImage}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{
                borderRadius: "10px",
                padding: "10px 24px",
                fontWeight: 600,
                background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                border: "none",
                boxShadow: "0 4px 12px rgba(72, 127, 255, 0.35)",
              }}
              disabled={loading || uploadingImage}
            >
              {loading || uploadingImage ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" />
                  {uploadingImage ? "Uploading..." : banner ? "Updating..." : "Adding..."}
                </>
              ) : (
                <>
                  <Icon icon={banner ? "mdi:check-circle" : "mdi:plus-circle"} className="me-2" style={{ fontSize: "18px" }} />
                  {banner ? "Update Banner" : "Add Banner"}
                </>
              )}
            </button>
          </div>
        </form>
      </Modal.Body>
    </Modal>
  );
};

export default BannerModal;
