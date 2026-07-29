"use client";

import { useState, useEffect } from "react";
import { Modal, Button } from "react-bootstrap";
import { Icon } from "@iconify/react/dist/iconify.js";
import toast from "react-hot-toast";
import { addBadge, updateBadge } from "@/services/badgeApi";

const BadgeModal = ({ open, setOpen, badge, onSuccess }) => {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#487FFF");
  const [colorInput, setColorInput] = useState("#487FFF");
  const [loading, setLoading] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);

  const predefinedColors = [
    "#487FFF", "#8B5CF6", "#EC4899", "#10B981", "#F59E0B",
    "#EF4444", "#3B82F6", "#A855F7", "#14B8A6", "#F97316",
    "#6366F1", "#8B5CF6", "#EC4899", "#06B6D4", "#84CC16",
  ];

  useEffect(() => {
    if (badge) {
      setName(badge.name || "");
      setColor(badge.color || "#487FFF");
      setColorInput(badge.color || "#487FFF");
    } else {
      setName("");
      setColor("#487FFF");
      setColorInput("#487FFF");
    }
  }, [badge, open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!name.trim()) {
      toast.error("Please enter a badge name");
      return;
    }

    if (!color || !color.match(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)) {
      toast.error("Please enter a valid color code");
      return;
    }

    setLoading(true);
    try {
      const payload = { name: name.trim(), color };
      
      if (badge) {
        await updateBadge(badge._id, payload);
        toast.success("Badge updated successfully");
      } else {
        await addBadge(payload);
        toast.success("Badge added successfully");
      }
      
      setOpen(false);
      onSuccess?.();
    } catch (error) {
      console.error("Error saving badge:", error);
      toast.error(error?.response?.data?.message || "Failed to save badge");
    } finally {
      setLoading(false);
    }
  };

  const handleColorInputChange = (e) => {
    const value = e.target.value;
    setColorInput(value);
    if (value.match(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)) {
      setColor(value);
    }
  };

  const handleColorSelect = (selectedColor) => {
    setColor(selectedColor);
    setColorInput(selectedColor);
    setShowColorPicker(false);
  };

  return (
    <Modal
      show={open}
      onHide={() => setOpen(false)}
      centered
      size="md"
      className="modern-modal"
    >
      <Modal.Header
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
              <Icon icon="mdi:badge-account" className="text-white" style={{ fontSize: "20px" }} />
            </div>
            <div className="flex-grow-1">
              <h4 className="mb-0 fw-bold" style={{ color: "#2d3748", fontSize: "24px" }}>
                {badge ? "Edit Badge" : "Add Badge"}
              </h4>
              <p className="mb-0 text-muted" style={{ fontSize: "13px" }}>
                {badge ? "Update badge details" : "Create a new badge"}
              </p>
            </div>
          </div>
        </div>
      </Modal.Header>

      <Modal.Body className="bg-light" style={{ padding: "28px" }}>
        <form onSubmit={handleSubmit}>
          {/* Badge Name */}
          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: "0.9375rem" }}>
              Badge Name <span className="text-danger">*</span>
            </label>
            <div className="position-relative">
              <Icon
                icon="mdi:badge-account-outline"
                style={{
                  position: "absolute",
                  left: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  fontSize: "20px",
                  color: "#9CA3AF",
                  zIndex: 1,
                }}
              />
              <input
                type="text"
                className="form-control ps-5"
                placeholder="Enter badge name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{
                  borderRadius: "10px",
                  border: "1px solid #E5E7EB",
                  fontSize: "0.9375rem",
                  height: "48px",
                  paddingLeft: "44px",
                }}
                required
              />
            </div>
          </div>

          {/* Color Selection */}
          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: "0.9375rem" }}>
              Badge Color <span className="text-danger">*</span>
            </label>
            
            {/* Color Preview */}
            <div className="mb-3">
              <div
                className="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-3"
                style={{
                  background: "#F9FAFB",
                  border: `2px solid ${color}`,
                  boxShadow: `0 2px 8px ${color}40`,
                }}
              >
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "8px",
                    background: color,
                    border: "2px solid #fff",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                  }}
                />
                <span className="fw-semibold" style={{ color: "#1F2937", fontSize: "0.9375rem" }}>
                  {name || "Badge Preview"}
                </span>
              </div>
            </div>

            {/* Color Picker Toggle */}
            <div className="d-flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => setShowColorPicker(!showColorPicker)}
                className="btn btn-outline-primary d-flex align-items-center gap-2 flex-grow-1"
                style={{
                  borderRadius: "10px",
                  padding: "10px 16px",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  border: "2px solid #487FFF",
                }}
              >
                <Icon icon="mdi:palette-outline" style={{ fontSize: "18px" }} />
                {showColorPicker ? "Hide" : "Show"} Color Picker
              </button>
            </div>

            {/* Predefined Colors Grid */}
            {showColorPicker && (
              <div className="mb-3">
                <p className="mb-2 small text-muted fw-semibold">Predefined Colors</p>
                <div className="d-flex flex-wrap gap-2">
                  {predefinedColors.map((preColor) => (
                    <button
                      key={preColor}
                      type="button"
                      onClick={() => handleColorSelect(preColor)}
                      className="border-0 rounded-2"
                      style={{
                        width: "40px",
                        height: "40px",
                        background: preColor,
                        border: color === preColor ? "3px solid #1F2937" : "2px solid #E5E7EB",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                        boxShadow: color === preColor ? `0 4px 12px ${preColor}80` : "0 2px 4px rgba(0,0,0,0.1)",
                        transform: color === preColor ? "scale(1.1)" : "scale(1)",
                      }}
                      onMouseEnter={(e) => {
                        if (color !== preColor) {
                          e.currentTarget.style.transform = "scale(1.15)";
                          e.currentTarget.style.boxShadow = `0 4px 12px ${preColor}60`;
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (color !== preColor) {
                          e.currentTarget.style.transform = "scale(1)";
                          e.currentTarget.style.boxShadow = "0 2px 4px rgba(0,0,0,0.1)";
                        }
                      }}
                      title={preColor}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Manual Color Input */}
            <div className="position-relative">
              <Icon
                icon="mdi:code-tags"
                style={{
                  position: "absolute",
                  left: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  fontSize: "18px",
                  color: "#9CA3AF",
                  zIndex: 1,
                }}
              />
              <input
                type="text"
                className="form-control ps-5"
                placeholder="#487FFF"
                value={colorInput}
                onChange={handleColorInputChange}
                style={{
                  borderRadius: "10px",
                  border: "1px solid #E5E7EB",
                  fontSize: "0.9375rem",
                  height: "48px",
                  paddingLeft: "44px",
                  fontFamily: "monospace",
                }}
              />
              <div className="position-absolute" style={{ right: "12px", top: "50%", transform: "translateY(-50%)" }}>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => {
                    setColor(e.target.value);
                    setColorInput(e.target.value);
                  }}
                  style={{
                    width: "36px",
                    height: "36px",
                    border: "none",
                    borderRadius: "8px",
                    cursor: "pointer",
                  }}
                />
              </div>
            </div>
            <p className="mt-2 mb-0 small text-muted">
              Enter hex color code (e.g., #487FFF) or use the color picker
            </p>
          </div>

          {/* Action Buttons */}
          <div className="d-flex gap-2 justify-content-end mt-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn btn-light"
              style={{
                borderRadius: "10px",
                padding: "10px 24px",
                fontSize: "0.9375rem",
                fontWeight: 600,
                border: "1px solid #E5E7EB",
              }}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{
                borderRadius: "10px",
                padding: "10px 24px",
                fontSize: "0.9375rem",
                fontWeight: 600,
                background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                border: "none",
                boxShadow: "0 4px 12px rgba(72, 127, 255, 0.35)",
              }}
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="spinner-border spinner-border-sm me-2" style={{ width: "16px", height: "16px" }} />
                  {badge ? "Updating..." : "Adding..."}
                </>
              ) : (
                <>
                  <Icon icon={badge ? "mdi:check-circle" : "mdi:plus-circle"} style={{ fontSize: "18px", marginRight: "6px" }} />
                  {badge ? "Update Badge" : "Add Badge"}
                </>
              )}
            </button>
          </div>
        </form>
      </Modal.Body>
    </Modal>
  );
};

export default BadgeModal;
