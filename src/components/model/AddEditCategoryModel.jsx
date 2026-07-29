"use client";
import axiosInstance from "@/axiosInstance/axiosInstance";
import React, { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import { Icon } from "@iconify/react/dist/iconify.js";
import toast from "react-hot-toast";
import useSWR from "swr";
import { getBadges } from "@/services/badgeApi";
import { useApp } from "@/context/AppContext";
import useAppList from "@/hook/useAppList";
import { getImageUrl } from "@/lib/imageUtils";

/** R2 uploads: shared folder for category hero/background (not per-category subfolders). */
const CATEGORY_BG_R2_FOLDER = "filter/category";

const payloadImageValue = (fullUrl) => {
  if (!fullUrl) return null;
  const t = String(fullUrl).trim();
  if (!t) return null;
  if (!t.startsWith("http://") && !t.startsWith("https://")) {
    return t.startsWith("/") ? t.slice(1) : t;
  }
  const imageBaseUrl = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "").trim();
  if (imageBaseUrl) {
    const baseUrls = [`${imageBaseUrl}/`, imageBaseUrl];
    for (const baseUrl of baseUrls) {
      if (t.startsWith(baseUrl)) return t.replace(baseUrl, "");
    }
  }
  return t;
};

const AddEditCategoryModel = ({
  open,
  setOpen,
  rowData,
  setRowData,
  isEdit,
  fetchData,
  /** When adding, pre-select type if list filter is `image` | `video` */
  initialMediaType = null,
}) => {
  const [data, setData] = useState({
    name: "",
    /** `image` | `video` — sent as API field `type` */
    mediaType: "image",
    badgeName: "",
    badgeColor: "",
    badgeId: "",
    isPremium: false,
    isEnable: true,
    order: 0,
    packageName: "",
  });
  /** Background: optional URL or file upload (stored as `categoryBackgroundImage`). */
  const [bgInputMode, setBgInputMode] = useState("url");
  const [manualBgUrl, setManualBgUrl] = useState("");
  const [bgSelectedFile, setBgSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [badgeDropdownOpen, setBadgeDropdownOpen] = useState(false);
  const [badgeSearch, setBadgeSearch] = useState("");
  const [appDropdownOpen, setAppDropdownOpen] = useState(false);
  const [appSearch, setAppSearch] = useState("");

  const { selectedApp } = useApp();

  const { data: apps = [] } = useAppList();
  const allApps = Array.isArray(apps) ? apps : [];

  const filteredApps = allApps.filter((app) =>
    (app.name || "").toLowerCase().includes(appSearch.toLowerCase()) ||
    (app.packageName || "").toLowerCase().includes(appSearch.toLowerCase()),
  );

  // Fetch badges
  const { data: badges = [], isLoading: badgesLoading } = useSWR(
    open ? "badges" : null,
    getBadges,
    {
      revalidateOnFocus: false,
    }
  );

  const filteredBadges = badges.filter((badge) =>
    badge.name?.toLowerCase().includes(badgeSearch.toLowerCase())
  );

  const [bgBlobUrl, setBgBlobUrl] = React.useState(null);
  React.useEffect(() => {
    if (!bgSelectedFile) {
      setBgBlobUrl(null);
      return undefined;
    }
    const u = URL.createObjectURL(bgSelectedFile);
    setBgBlobUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [bgSelectedFile]);

  const resolvedCategoryBgPreview = () => {
    if (bgBlobUrl) return bgBlobUrl;
    if (bgInputMode === "url") {
      const t = (manualBgUrl || "").trim();
      if (!t) return "";
      return t.startsWith("http://") || t.startsWith("https://") ? t : getImageUrl(t);
    }
    if (isEdit && rowData?.categoryBackgroundImage) return getImageUrl(rowData.categoryBackgroundImage);
    return "";
  };

  const validateForm = () => {
    let errors = {};
    let formIsValid = true;

    if (!data.name) {
      formIsValid = false;
      errors["name"] = "Please enter category name";
    }

    setErrors(errors);
    return formIsValid;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setData((prevData) => ({
      ...prevData,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Resolve the app this category belongs to. For create we default to the
    // currently selected workspace (the user can still pick a different app in
    // the dropdown before saving). For edit we use whatever is currently in
    // the form — moving a category to a different app is allowed and the
    // backend cascades the change to all its filters.
    const boundPackageName = isEdit
      ? data.packageName || rowData?.packageName || ""
      : data.packageName || selectedApp?.packageName || "";

    if (!boundPackageName) {
      toast.error("Please select an app for this category.");
      return;
    }

    if (!validateForm()) return;

    setLoading(true);
    try {
      // Flat payload — one category belongs to one app. No more `appConfigs`.
      let categoryBackgroundImage = null;
      if (bgInputMode === "url") {
        const raw = (manualBgUrl || "").trim();
        categoryBackgroundImage = raw ? payloadImageValue(raw) : null;
      } else if (bgSelectedFile) {
        const formData = new FormData();
        formData.append("images", bgSelectedFile);
        formData.append("folderName", CATEGORY_BG_R2_FOLDER);
        const uploadResponse = await axiosInstance.post("upload/media", formData);
        const uploaded = uploadResponse?.data?.data?.urls?.[0];
        categoryBackgroundImage = uploaded ? payloadImageValue(uploaded) : null;
      } else if (isEdit && rowData?.categoryBackgroundImage) {
        categoryBackgroundImage = rowData.categoryBackgroundImage;
      }

      const payload = {
        name: data.name,
        type: data.mediaType === "video" ? "video" : "image",
        packageName: boundPackageName,
        badgeId: data.badgeId || null,
        isPremium: !!data.isPremium,
        isEnable: data.isEnable ?? true,
        order: Number(data.order) || 0,
        ...(categoryBackgroundImage != null && categoryBackgroundImage !== ""
          ? { categoryBackgroundImage }
          : { categoryBackgroundImage: null }),
      };

      if (isEdit) {
        const originalPkg = rowData?.packageName || "";
        const isMovingApp = originalPkg && originalPkg !== boundPackageName;
        await axiosInstance.put(`admin/category/update/${rowData._id}`, payload);
        toast.success(
          isMovingApp
            ? "Category moved to the selected app (all its filters moved too)"
            : "Category updated successfully",
        );
      } else {
        await axiosInstance.post(`admin/category/add`, payload);
        toast.success("Category add successfully");
      }

      if (fetchData) fetchData();
      clear();
    } catch (error) {
      toast.error(error?.response?.data?.message || error?.message || "Failed to save category");
    } finally {
      setLoading(false);
    }
  };

  const clear = () => {
    setOpen(false);
    setRowData({});
    setData({
      name: "",
      mediaType: "image",
      badgeName: "",
      badgeColor: "",
      badgeId: "",
      isPremium: false,
      isEnable: true,
      order: 0,
      packageName: "",
    });
    setErrors({});
    setBadgeDropdownOpen(false);
    setBadgeSearch("");
    setAppDropdownOpen(false);
    setAppSearch("");
    setBgInputMode("url");
    setManualBgUrl("");
    setBgSelectedFile(null);
  };

  useEffect(() => {
    if (open) {
      if (isEdit) {
        // Category docs are flat — every field sits at the root of rowData.
        const rawType = String(rowData?.type ?? "image").toLowerCase().trim();
        const mediaType = rawType === "video" ? "video" : "image";
        setData({
          name: rowData.name || "",
          mediaType,
          badgeName: rowData.badgeName || "",
          badgeColor: rowData.badgeColor || "",
          badgeId: rowData.badgeId || "",
          isPremium: rowData.isPremium ?? false,
          isEnable: rowData.isEnable ?? true,
          order: rowData.order ?? 0,
          packageName: rowData.packageName || "",
        });
        const bg = rowData?.categoryBackgroundImage;
        setManualBgUrl(bg ? getImageUrl(bg) : "");
        setBgInputMode("url");
        setBgSelectedFile(null);
      } else {
        const fromFilter =
          initialMediaType === "video" || initialMediaType === "image"
            ? initialMediaType
            : "image";
        setData({
          name: "",
          mediaType: fromFilter,
          badgeName: "",
          badgeColor: "",
          badgeId: "",
          isPremium: false,
          isEnable: true,
          order: 0,
          packageName: selectedApp?.packageName || "",
        });
        setManualBgUrl("");
        setBgInputMode("url");
        setBgSelectedFile(null);
      }
    }
    setBadgeDropdownOpen(false);
    setBadgeSearch("");
    setAppDropdownOpen(false);
    setAppSearch("");
  }, [isEdit, rowData, open, initialMediaType, selectedApp?.packageName]);

  return (
    <>
      <Modal
        show={open}
        centered
        size="lg"
        onHide={clear}
        aria-labelledby="categoryModalLabel"
        aria-hidden="true"
        className="addedit-category-modal"
      >
        <Modal.Header closeButton>
          <Modal.Title id="example-modal-sizes-title-lg">
            {isEdit ? "Update" : "Add"} Category
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="overlay overlay-block cursor-default p-3 p-md-4">
          <div className="card-body pt-0 pb-0">
            <div className="mb-16">
              <label
                htmlFor="name"
                className="form-label fw-semibold text-primary-light text-sm mb-8"
              >
                Category Name
              </label>
              <input
                type="text"
                className="form-control radius-8"
                id="name"
                name="name"
                placeholder="Enter Name"
                onChange={handleChange}
                value={data.name}
              />
              <span style={{ color: "red", fontSize: "10px" }}>
                {errors["name"]}
              </span>
            </div>

            <div className="mb-16">
              <label className="form-label fw-semibold text-primary-light text-sm mb-8 d-block">
                Category type
              </label>
              <p className="text-muted small mb-12">
                Choose whether this category is for <strong>image</strong> or <strong>video</strong> templates. You can change this when editing.
              </p>
              <div
                className="d-flex flex-wrap gap-2 p-2 radius-12 border"
                style={{ background: "#F9FAFB", borderColor: "#E5E7EB" }}
                role="group"
                aria-label="Category media type"
              >
                {[
                  { value: "image", label: "Image", icon: "mdi:image-multiple-outline" },
                  { value: "video", label: "Video", icon: "mdi:video-outline" },
                ].map(({ value, label, icon }) => (
                  <label
                    key={value}
                    className={`d-flex align-items-center gap-2 px-16 py-10 radius-8 mb-0 cursor-pointer flex-grow-1 flex-sm-grow-0 ${
                      data.mediaType === value
                        ? "text-white shadow-sm"
                        : "bg-white text-secondary border"
                    }`}
                    style={{
                      borderColor: data.mediaType === value ? "transparent" : "#E5E7EB",
                      background:
                        data.mediaType === value
                          ? "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)"
                          : undefined,
                      minWidth: "120px",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      className="visually-hidden"
                      name="mediaType"
                      value={value}
                      checked={data.mediaType === value}
                      onChange={handleChange}
                    />
                    <Icon icon={icon} style={{ fontSize: "20px" }} />
                    <span className="fw-semibold">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Optional category wallpaper / hero (API: categoryBackgroundImage, R2: filter/category/) */}
            <div className="mb-16">
              <label className="form-label fw-semibold text-primary-light text-sm mb-8 d-block">
                Category background image{" "}
                <span className="text-muted small fw-normal">(optional)</span>
              </label>
              <p className="text-muted small mb-12">
                Paste a direct image URL, or upload a file. Uploads are stored under{" "}
                <code className="user-select-all">{CATEGORY_BG_R2_FOLDER}</code> on your CDN (same pattern as
                filter assets, without creating a per-category folder).
              </p>
              <div
                className="d-flex flex-wrap gap-2 p-2 radius-12 border mb-12"
                style={{ background: "#F9FAFB", borderColor: "#E5E7EB" }}
                role="group"
                aria-label="Background image source"
              >
                {[
                  { value: "url", label: "Image URL", icon: "mdi:link-variant" },
                  { value: "upload", label: "Upload file", icon: "mdi:cloud-upload-outline" },
                ].map(({ value, label, icon }) => (
                  <label
                    key={value}
                    className={`d-flex align-items-center gap-2 px-16 py-10 radius-8 mb-0 cursor-pointer flex-grow-1 flex-sm-grow-0 ${
                      bgInputMode === value ? "text-white shadow-sm" : "bg-white text-secondary border"
                    }`}
                    style={{
                      borderColor: bgInputMode === value ? "transparent" : "#E5E7EB",
                      background:
                        bgInputMode === value
                          ? "linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)"
                          : undefined,
                      minWidth: "130px",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      className="visually-hidden"
                      name="categoryBgMode"
                      checked={bgInputMode === value}
                      onChange={() => {
                        setBgInputMode(value);
                        if (value === "url") setBgSelectedFile(null);
                      }}
                    />
                    <Icon icon={icon} style={{ fontSize: "20px" }} />
                    <span className="fw-semibold">{label}</span>
                  </label>
                ))}
              </div>

              {bgInputMode === "url" ? (
                <div>
                  <input
                    type="text"
                    className="form-control radius-8"
                    placeholder="https://… or relative CDN path"
                    value={manualBgUrl}
                    onChange={(e) => setManualBgUrl(e.target.value)}
                  />
                </div>
              ) : (
                <div>
                  <input
                    type="file"
                    accept="image/*"
                    className="form-control radius-8"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      setBgSelectedFile(f || null);
                    }}
                  />
                  {bgSelectedFile && (
                    <p className="small text-muted mt-2 mb-0">
                      Selected: <strong>{bgSelectedFile.name}</strong>
                    </p>
                  )}
                  {isEdit && !bgSelectedFile && rowData?.categoryBackgroundImage && (
                    <p className="small text-muted mt-2 mb-0">
                      No new file selected — current background will be kept until you choose a file or switch to URL
                      and save.
                    </p>
                  )}
                </div>
              )}

              {resolvedCategoryBgPreview() ? (
                <div
                  className="mt-12 p-12 rounded-3 border d-inline-block"
                  style={{ borderColor: "#E5E7EB", background: "#fafafa" }}
                >
                  <div className="small text-muted mb-8 fw-semibold">Preview</div>
                  <img
                    src={resolvedCategoryBgPreview()}
                    alt=""
                    className="rounded-2 d-block"
                    style={{ maxWidth: "100%", maxHeight: "180px", objectFit: "contain" }}
                  />
                </div>
              ) : null}
            </div>

            {/* Badge Selection */}
            <div className="mb-16">
              <label
                htmlFor="badgeId"
                className="form-label fw-semibold text-primary-light text-sm mb-8"
              >
                Select Badge <span className="text-muted small">(Optional)</span>
              </label>
              
              {/* Show Current Badge with Remove Button */}
              {(data.badgeId || data.badgeName) && (() => {
                const selectedBadge = data.badgeId ? badges.find((b) => b._id === data.badgeId) : null;
                // Fallback to badgeName and badgeColor if badge not found in badges array
                const badgeName = selectedBadge?.name || data.badgeName || "Badge";
                const badgeColor = selectedBadge?.color || data.badgeColor || "#487FFF";
                
                return (
                  <div className="mb-3">
                    <div
                      className="d-flex align-items-center justify-content-between p-3 rounded-3 border"
                      style={{
                        background: "linear-gradient(135deg, rgba(72, 127, 255, 0.05) 0%, rgba(139, 92, 246, 0.05) 100%)",
                        borderColor: "#E5E7EB",
                      }}
                    >
                      <div className="d-flex align-items-center gap-3">
                        <div
                          style={{
                            width: "40px",
                            height: "40px",
                            borderRadius: "10px",
                            background: badgeColor,
                            border: "2px solid #fff",
                            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                            flexShrink: 0,
                          }}
                        />
                        <div>
                          <div className="fw-bold" style={{ color: "#1F2937", fontSize: "1rem" }}>
                            {badgeName}
                          </div>
                          <div className="small text-muted" style={{ fontFamily: "monospace", fontSize: "0.75rem" }}>
                            {badgeColor}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setData((prev) => ({ ...prev, badgeId: "", badgeName: "", badgeColor: "" }));
                        }}
                        className="btn btn-sm btn-light d-flex align-items-center justify-content-center"
                        style={{
                          width: "32px",
                          height: "32px",
                          borderRadius: "8px",
                          padding: 0,
                          border: "1px solid #E5E7EB",
                          transition: "all 0.2s ease",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = "#fee2e2";
                          e.currentTarget.style.borderColor = "#ef4444";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = "#fff";
                          e.currentTarget.style.borderColor = "#E5E7EB";
                        }}
                        title="Remove badge"
                      >
                        <Icon icon="mdi:close" style={{ fontSize: "18px", color: "#ef4444" }} />
                      </button>
                    </div>
                  </div>
                );
              })()}

              <div className="position-relative">
                <div
                  className="form-control radius-8 d-flex align-items-center justify-content-between"
                  style={{
                    cursor: "pointer",
                    minHeight: "40px",
                    padding: "8px 12px",
                    border: "1px solid #E5E7EB",
                    background: "#fff",
                  }}
                  onClick={() => setBadgeDropdownOpen(!badgeDropdownOpen)}
                >
                  {(data.badgeId || data.badgeName) ? (
                    <span className="text-muted">Change badge</span>
                  ) : (
                    <span className="text-muted">Select a badge (Optional)</span>
                  )}
                  <Icon
                    icon={badgeDropdownOpen ? "mdi:chevron-up" : "mdi:chevron-down"}
                    style={{ fontSize: "20px", color: "#9CA3AF", flexShrink: 0 }}
                  />
                </div>

                {badgeDropdownOpen && (
                  <>
                    <div
                      className="position-fixed top-0 start-0 w-100 h-100"
                      style={{ zIndex: 1040 }}
                      onClick={() => setBadgeDropdownOpen(false)}
                    />
                    <div
                      className="position-absolute w-100 bg-white border rounded-3 shadow-lg"
                      style={{
                        top: "100%",
                        left: 0,
                        marginTop: "4px",
                        zIndex: 1051,
                        maxHeight: "300px",
                        overflow: "hidden",
                        display: "flex",
                        flexDirection: "column",
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Search Input */}
                      <div className="p-3 border-bottom">
                        <div className="position-relative">
                          <Icon
                            icon="ion:search-outline"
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
                            placeholder="Search badges..."
                            value={badgeSearch}
                            onChange={(e) => setBadgeSearch(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              borderRadius: "8px",
                              border: "1px solid #E5E7EB",
                              fontSize: "0.875rem",
                              height: "40px",
                            }}
                          />
                        </div>
                      </div>

                      {/* Badge List */}
                      <div style={{ overflowY: "auto", maxHeight: "240px" }}>
                        {/* Clear Selection Option */}
                        <div
                          className="px-3 py-2 d-flex align-items-center gap-2"
                          style={{
                            cursor: "pointer",
                            borderBottom: "1px solid #F3F4F6",
                            transition: "background 0.2s ease",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = "#F9FAFB";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = "#fff";
                          }}
                          onClick={() => {
                            setData((prev) => ({ ...prev, badgeId: "" }));
                            setBadgeDropdownOpen(false);
                            setBadgeSearch("");
                          }}
                        >
                          <Icon icon="mdi:close-circle" style={{ fontSize: "20px", color: "#9CA3AF" }} />
                          <span className="text-muted" style={{ fontSize: "0.875rem" }}>
                            Clear Selection
                          </span>
                        </div>

                        {badgesLoading ? (
                          <div className="p-4 text-center">
                            <div className="spinner-border spinner-border-sm text-primary" />
                            <p className="mt-2 mb-0 small text-muted">Loading badges...</p>
                          </div>
                        ) : filteredBadges.length === 0 ? (
                          <div className="p-4 text-center">
                            <Icon icon="mdi:badge-off-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
                            <p className="mt-2 mb-0 small text-muted">
                              {badgeSearch ? "No badges found" : "No badges available"}
                            </p>
                          </div>
                        ) : (
                          filteredBadges.map((badge) => (
                            <div
                              key={badge._id}
                              className="px-3 py-3 d-flex align-items-center gap-3"
                              style={{
                                cursor: "pointer",
                                borderBottom: "1px solid #F3F4F6",
                                background: data.badgeId === badge._id ? "rgba(72, 127, 255, 0.05)" : "#fff",
                                transition: "all 0.2s ease",
                              }}
                              onMouseEnter={(e) => {
                                if (data.badgeId !== badge._id) {
                                  e.currentTarget.style.background = "#F9FAFB";
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (data.badgeId !== badge._id) {
                                  e.currentTarget.style.background = "#fff";
                                }
                              }}
                              onClick={() => {
                                setData((prev) => ({ ...prev, badgeId: badge._id }));
                                setBadgeDropdownOpen(false);
                                setBadgeSearch("");
                              }}
                            >
                              <div
                                style={{
                                  width: "32px",
                                  height: "32px",
                                  borderRadius: "8px",
                                  background: badge.color,
                                  border: "2px solid #fff",
                                  boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                                  flexShrink: 0,
                                }}
                              />
                              <div className="flex-grow-1 min-w-0">
                                <div className="fw-semibold" style={{ color: "#1F2937", fontSize: "0.9375rem" }}>
                                  {badge.name}
                                </div>
                                <div className="small text-muted" style={{ fontFamily: "monospace", fontSize: "0.75rem" }}>
                                  {badge.color}
                                </div>
                              </div>
                              {data.badgeId === badge._id && (
                                <Icon icon="mdi:check-circle" style={{ fontSize: "20px", color: "#487FFF", flexShrink: 0 }} />
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* App context - Add: selected app. Edit: Move to app */}
            {!isEdit && selectedApp && (
              <div
                className="mb-16 p-3 rounded-3 border d-flex align-items-center gap-3"
                style={{
                  background: "linear-gradient(135deg, rgba(72,127,255,0.06) 0%, rgba(108,92,231,0.06) 100%)",
                  borderColor: "rgba(72,127,255,0.2)",
                }}
              >
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold"
                  style={{
                    width: "40px",
                    height: "40px",
                    fontSize: "14px",
                    background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                  }}
                >
                  {(selectedApp.name || "?")[0]}
                </div>
                <div>
                  <div className="fw-semibold text-secondary-light">{selectedApp.name || "App"}</div>
                  <code className="text-muted small">{selectedApp.packageName}</code>
                  <div className="text-muted small mt-1">This category will be created for this app only</div>
                </div>
              </div>
            )}

            {/* Edit mode: single-select app dropdown. Admin can move the
                category to a different app — the backend cascades the change
                to every filter inside this category. */}
            {isEdit && (() => {
              const currentPkg = data.packageName || rowData?.packageName || "";
              const currentApp = allApps.find((a) => a.packageName === currentPkg);
              const originalPkg = rowData?.packageName || "";
              const hasMoved = originalPkg && originalPkg !== currentPkg;
              const originalApp = allApps.find((a) => a.packageName === originalPkg);
              return (
                <div className="mb-16">
                  <label className="form-label fw-semibold text-primary-light text-sm mb-8 d-inline-flex align-items-center gap-2">
                    <Icon icon="mdi:application" style={{ fontSize: "18px" }} />
                    <span>App</span>
                  </label>

                  <div className="position-relative">
                    <div
                      className="form-control radius-8 d-flex align-items-center"
                      style={{
                        cursor: "pointer",
                        minHeight: "56px",
                        padding: "8px 12px",
                        border: "1px solid #E5E7EB",
                        background: "#fff",
                        gap: "12px",
                      }}
                      onClick={() => setAppDropdownOpen(!appDropdownOpen)}
                    >
                      {currentApp?.image ? (
                        <img
                          src={currentApp.image}
                          alt=""
                          className="rounded-circle flex-shrink-0"
                          style={{ width: "40px", height: "40px", objectFit: "cover" }}
                        />
                      ) : (
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0"
                          style={{
                            width: "40px",
                            height: "40px",
                            fontSize: "14px",
                            background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                          }}
                        >
                          {(currentApp?.name || currentPkg || "?")[0].toUpperCase()}
                        </div>
                      )}
                      <div className="flex-grow-1 min-w-0 d-flex flex-column justify-content-center" style={{ lineHeight: 1.2 }}>
                        <div
                          className="fw-semibold text-primary-light text-truncate"
                          style={{ fontSize: "14px" }}
                        >
                          {currentApp?.name || currentPkg || "Select app"}
                        </div>
                        <code
                          className="text-muted text-truncate d-block"
                          style={{ fontSize: "12px", padding: 0, background: "transparent" }}
                        >
                          {currentPkg || "—"}
                        </code>
                      </div>
                      <Icon
                        icon={appDropdownOpen ? "mdi:chevron-up" : "mdi:chevron-down"}
                        style={{ fontSize: "20px", color: "#9CA3AF", flexShrink: 0 }}
                      />
                    </div>

                    {appDropdownOpen && (
                      <>
                        <div
                          className="position-fixed top-0 start-0 w-100 h-100"
                          style={{ zIndex: 1040 }}
                          onClick={() => {
                            setAppDropdownOpen(false);
                            setAppSearch("");
                          }}
                        />
                        <div
                          className="position-absolute w-100 bg-white border rounded-3 shadow-lg"
                          style={{
                            top: "100%",
                            left: 0,
                            marginTop: "4px",
                            zIndex: 1051,
                            maxHeight: "320px",
                            overflow: "hidden",
                            display: "flex",
                            flexDirection: "column",
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="p-3 border-bottom">
                            <div className="position-relative">
                              <Icon
                                icon="ion:search-outline"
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
                                placeholder="Search apps..."
                                value={appSearch}
                                onChange={(e) => setAppSearch(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  borderRadius: "8px",
                                  border: "1px solid #E5E7EB",
                                  fontSize: "0.875rem",
                                  height: "40px",
                                }}
                              />
                            </div>
                          </div>

                          <div style={{ overflowY: "auto", maxHeight: "240px" }}>
                            {filteredApps.length === 0 ? (
                              <div className="p-4 text-center text-muted small">
                                {appSearch ? "No apps found" : "No apps available"}
                              </div>
                            ) : (
                              filteredApps.map((app) => {
                                const isSelected = app.packageName === currentPkg;
                                return (
                                  <div
                                    key={app._id}
                                    className="px-3 py-3 d-flex align-items-center gap-3"
                                    style={{
                                      cursor: "pointer",
                                      borderBottom: "1px solid #F3F4F6",
                                      background: isSelected ? "rgba(72, 127, 255, 0.08)" : "#fff",
                                      transition: "background 0.2s",
                                    }}
                                    onMouseEnter={(e) => {
                                      if (!isSelected) e.currentTarget.style.background = "#F9FAFB";
                                    }}
                                    onMouseLeave={(e) => {
                                      if (!isSelected) e.currentTarget.style.background = "#fff";
                                    }}
                                    onClick={() => {
                                      setData((prev) => ({ ...prev, packageName: app.packageName }));
                                      setAppDropdownOpen(false);
                                      setAppSearch("");
                                    }}
                                  >
                                    {app.image ? (
                                      <img
                                        src={app.image}
                                        alt=""
                                        className="rounded-circle flex-shrink-0"
                                        style={{ width: "36px", height: "36px", objectFit: "cover" }}
                                      />
                                    ) : (
                                      <div
                                        className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0"
                                        style={{
                                          width: "36px",
                                          height: "36px",
                                          fontSize: "13px",
                                          background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                                        }}
                                      >
                                        {(app.name || "?")[0].toUpperCase()}
                                      </div>
                                    )}
                                    <div className="flex-grow-1 min-w-0 d-flex flex-column justify-content-center" style={{ lineHeight: 1.2 }}>
                                      <div className="d-flex align-items-center gap-2 flex-wrap">
                                        <span className="fw-semibold" style={{ fontSize: "14px" }}>{app.name || "—"}</span>
                                        {isSelected && (
                                          <span className="badge bg-primary" style={{ fontSize: "10px" }}>Current</span>
                                        )}
                                      </div>
                                      <code
                                        className="text-muted text-truncate d-block"
                                        style={{ fontSize: "12px", padding: 0, background: "transparent" }}
                                      >
                                        {app.packageName}
                                      </code>
                                    </div>
                                    {isSelected && (
                                      <Icon icon="mdi:check-circle" className="text-primary flex-shrink-0" style={{ fontSize: "22px" }} />
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {hasMoved ? (
                    <div
                      className="mt-2 p-2 rounded-3 d-flex align-items-start gap-2"
                      style={{ background: "#fff7ed", border: "1px solid #fdba74" }}
                    >
                      <Icon icon="mdi:alert-circle" style={{ fontSize: "18px", color: "#c2410c", flexShrink: 0, marginTop: "1px" }} />
                      <div className="small" style={{ color: "#9a3412" }}>
                        Moving from <strong>{originalApp?.name || originalPkg}</strong> to{" "}
                        <strong>{currentApp?.name || currentPkg}</strong>. All filters in this
                        category will move to the new app on save.
                      </div>
                    </div>
                  ) : (
                    <p className="text-muted small mt-2 mb-0">
                      Choose a different app to move this category (and all its filters) to another workspace.
                    </p>
                  )}
                </div>
              );
            })()}

            <div className="mb-16">
              <label
                htmlFor="isPremium"
                className="form-label fw-semibold text-primary-light text-sm mb-8 d-block"
              >
                Premium Status
              </label>
              <div className="form-switch switch-primary d-flex align-items-center">
                <input
                  className="form-check-input"
                  type="checkbox"
                  role="switch"
                  id="isPremium"
                  name="isPremium"
                  checked={data.isPremium}
                  onChange={handleChange}
                  style={{ width: "3rem", height: "1.5rem", cursor: "pointer" }}
                />
                <label
                  className="form-check-label fw-semibold text-primary-light text-sm ms-3"
                  htmlFor="isPremium"
                  style={{ cursor: "pointer", userSelect: "none" }}
                >
                  {data.isPremium ? "Premium Category" : "Regular Category"}
                </label>
              </div>
            </div>

            {/* isEnable & order - Edit mode for selected app */}
            {isEdit && (
              <>
                <div className="mb-16">
                  <label
                    htmlFor="isEnable"
                    className="form-label fw-semibold text-primary-light text-sm mb-8 d-block"
                  >
                    Enabled
                  </label>
                  <div className="form-switch switch-primary d-flex align-items-center">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      role="switch"
                      id="isEnable"
                      name="isEnable"
                      checked={data.isEnable}
                      onChange={handleChange}
                      style={{ width: "3rem", height: "1.5rem", cursor: "pointer" }}
                    />
                    <label
                      className="form-check-label fw-semibold text-primary-light text-sm ms-3"
                      htmlFor="isEnable"
                      style={{ cursor: "pointer", userSelect: "none" }}
                    >
                      {data.isEnable ? "Enabled" : "Disabled"}
                    </label>
                  </div>
                </div>
                <div className="mb-16">
                  <label
                    htmlFor="order"
                    className="form-label fw-semibold text-primary-light text-sm mb-8"
                  >
                    Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    className="form-control radius-8"
                    id="order"
                    name="order"
                    placeholder="0"
                    value={data.order}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            onClick={clear}
            className="btn btn-light btn-elevate"
          >
            Cancel
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            className="btn btn-primary btn-elevate"
            disabled={loading}
          >
            {isEdit ? "Update" : "Submit"}
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default AddEditCategoryModel;
