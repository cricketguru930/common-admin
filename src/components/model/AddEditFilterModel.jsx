"use client";
import axiosInstance from "@/axiosInstance/axiosInstance";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import ImageUpload from "./ImageUpload";
import toast from "react-hot-toast";
import { getImageUrl, resolveAppIconSrc, appIconImgProps } from "@/lib/imageUtils";
import useCategoryList from "@/hook/useCategoryList";
import { Icon } from "@iconify/react";
import useSWR from "swr";
import { getBadges } from "@/services/badgeApi";
import { useApp } from "@/context/AppContext";
import useAppList from "@/hook/useAppList";

const INITIAL_FORMDATA = {
  name: "",
  prompt: "",
  badgeName: "",
  badgeColor: "#487FFF",
  badgeId: "",
  isEnable: true,
  isPremium: false,
  addRequired: false,
  order: "",
  packageName: "",
  selectedPackageNames: [],
};

const AddEditFilterModel = ({
  open,
  setOpen,
  rowData,
  setRowData,
  isEdit,
  fetchData,
  category_id,
  category_name,
  packageName: packageNameProp,
  /** From URL `ctype=`: when `video`, show videoUrl + videoThumbnail flow */
  pageCategoryType = null,
}) => {
  const { selectedApp } = useApp();
  const { data: apps = [] } = useAppList();
  const allApps = Array.isArray(apps) ? apps : [];
  const packageName = packageNameProp || selectedApp?.packageName;

  const [data, setData] = useState(INITIAL_FORMDATA);
  const [loading, setLoading] = useState(false);
  const [imgUrl, setImgUrl] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [categorySearch, setCategorySearch] = useState("");
  const prevOpenRef = useRef(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState(category_id);
  const [selectedCategoryName, setSelectedCategoryName] = useState(category_name);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [badgeDropdownOpen, setBadgeDropdownOpen] = useState(false);
  const [badgeSearch, setBadgeSearch] = useState("");
  const [appDropdownOpen, setAppDropdownOpen] = useState(false);
  const [imageChanged, setImageChanged] = useState(false);
  const [originalImageUrl, setOriginalImageUrl] = useState(null);
  const [imageInputMode, setImageInputMode] = useState("upload"); // "upload" | "url"
  const [manualImageUrl, setManualImageUrl] = useState("");

  /** Video category / video filter: `videoUrl` + poster `videoThumbnail` */
  const [videoUrl, setVideoUrl] = useState("");
  const [videoThumbInputMode, setVideoThumbInputMode] = useState("upload");
  const [thumbImgUrl, setThumbImgUrl] = useState(null);
  const [thumbSelectedFile, setThumbSelectedFile] = useState(null);
  const [manualThumbUrl, setManualThumbUrl] = useState("");
  const [videoThumbChanged, setVideoThumbChanged] = useState(false);

  const isVideoFilterMode =
    pageCategoryType === "video" ||
    (Boolean(isEdit) &&
      rowData &&
      Object.keys(rowData).length > 0 &&
      String(rowData.type || "").toLowerCase() === "video");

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
  const safeBadgeColor = useMemo(() => {
    const raw = (data?.badgeColor || "").trim();
    // Keep <input type="color" /> controlled with a valid value.
    if (/^#[0-9a-f]{6}$/i.test(raw)) return raw;
    return "#487FFF";
  }, [data?.badgeColor]);

  const { data: categoryListData, isLoading: isCategoryLoading } = useCategoryList();

  const categoryOptions =
    categoryListData?.category_data?.map((cat) => ({
      id: cat?._id,
      name: cat?.name,
    })) || [];

  const mergedCategoryOptions = useMemo(() => {
    const options = [...categoryOptions];
    if (selectedCategoryId && !options.some((option) => option.id === selectedCategoryId)) {
      options.unshift({
        id: selectedCategoryId,
        name: selectedCategoryName || "Current Category",
      });
    }
    return options;
  }, [categoryOptions, selectedCategoryId, selectedCategoryName]);

  const filteredCategories = useMemo(() => {
    if (!categorySearch) return mergedCategoryOptions;
    return mergedCategoryOptions.filter((cat) =>
      cat.name?.toLowerCase().includes(categorySearch.toLowerCase()),
    );
  }, [mergedCategoryOptions, categorySearch]);

  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!categoryDropdownOpen) return;
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setCategoryDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [categoryDropdownOpen]);

  useEffect(() => {
    if (isEdit && rowData) {
      setSelectedCategoryId(rowData?.categoryId || category_id);
      setSelectedCategoryName(rowData?.categoryName || category_name);
    } else {
      setSelectedCategoryId(category_id);
      setSelectedCategoryName(category_name);
    }
  }, [isEdit, rowData, category_id, category_name]);

  // Convert category name to camelCase
  const toCamelCase = (str) => {
    if (!str) return "";
    return str
      .split(/\s+/)
      .map((word, index) => {
        if (index === 0) {
          return word.toLowerCase();
        }
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join("");
  };

  const validateForm = () => {
    let errors = {};
    let formIsValid = true;

    if (isVideoFilterMode) {
      const v = (videoUrl || "").trim();
      if (!v) {
        formIsValid = false;
        errors["videoUrl"] = "Please enter the video URL (MP4, HLS, or CDN link)";
      }
      const hasManualThumb =
        videoThumbInputMode === "url" && (manualThumbUrl || "").trim().length > 0;
      const hasThumb = thumbImgUrl || thumbSelectedFile || hasManualThumb;
      const existingThumb =
        isEdit && (rowData?.videoThumbnail || rowData?.image) && !videoThumbChanged;
      if (!hasThumb && !existingThumb) {
        formIsValid = false;
        errors["videoThumbnail"] = "Upload a poster image or enter a thumbnail URL";
      }
      setErrors(errors);
      return formIsValid;
    }

    const hasManualUrl = imageInputMode === "url" && (manualImageUrl || "").trim().length > 0;
    const hasImage = imgUrl || selectedFile || hasManualUrl;
    if (!isEdit && !hasImage) {
      formIsValid = false;
      errors["image"] = "Please upload an image or enter an image URL";
    }
    if (isEdit && !hasImage) {
      formIsValid = false;
      errors["image"] = "Please upload an image or enter an image URL";
    }

    setErrors(errors);
    return formIsValid;
  };

  // Callback when image is changed/cropped
  const handleImageChanged = (changed) => {
    setImageChanged(changed);
  };

  const handleVideoThumbChanged = (changed) => {
    setVideoThumbChanged(changed);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  // Extract path from full URL when it contains NEXT_PUBLIC_IMAGE_BASE_URL; otherwise return full URL
  const extractPathFromUrl = (fullUrl) => {
    if (!fullUrl) return "";

    // If it's already a path (doesn't start with http), return as is
    if (!fullUrl.startsWith("http://") && !fullUrl.startsWith("https://")) {
      return fullUrl.startsWith("/") ? fullUrl.slice(1) : fullUrl;
    }

    const imageBaseUrl = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "").trim();
    if (imageBaseUrl) {
      const baseUrls = [`${imageBaseUrl}/`, imageBaseUrl];
      for (const baseUrl of baseUrls) {
        if (fullUrl.startsWith(baseUrl)) {
          return fullUrl.replace(baseUrl, "");
        }
      }
    }

    const uploadIndex = fullUrl.indexOf("/upload/");
    if (uploadIndex !== -1) {
      return fullUrl.substring(uploadIndex + "/upload/".length);
    }
    try {
      const urlObj = new URL(fullUrl);
      let path = urlObj.pathname.startsWith("/") ? urlObj.pathname.slice(1) : urlObj.pathname;
      if (path.startsWith("upload/")) path = path.replace("upload/", "");
      return path;
    } catch (e) {
      return fullUrl;
    }
  };

  // For payload: if URL contains our base URL send path; otherwise send full URL
  /** Empty / blank → null (unordered). Valid integer → number. */
  const orderToPayload = (orderVal) => {
    if (orderVal === "" || orderVal === null || orderVal === undefined) return null;
    const n = Number(orderVal);
    return Number.isFinite(n) ? n : null;
  };

  const getImagePayloadValue = (fullUrl) => {
    if (!fullUrl) return null;
    if (!fullUrl.startsWith("http://") && !fullUrl.startsWith("https://")) {
      return fullUrl.startsWith("/") ? fullUrl.slice(1) : fullUrl;
    }
    const imageBaseUrl = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "").trim();
    if (imageBaseUrl) {
      const baseUrls = [`${imageBaseUrl}/`, imageBaseUrl];
      for (const baseUrl of baseUrls) {
        if (fullUrl.startsWith(baseUrl)) {
          return fullUrl.replace(baseUrl, "");
        }
      }
    }
    return fullUrl;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (validateForm()) {
      setLoading(true);
      try {
        const targetCategoryId = selectedCategoryId || category_id;
        if (!targetCategoryId) {
          toast.error("Please select a category");
          setLoading(false);
          return;
        }

        const effectiveImgUrl = imageInputMode === "url" && (manualImageUrl || "").trim() ? manualImageUrl.trim() : imgUrl;
        let finalImageUrl = effectiveImgUrl;
        let imagePayloadValue = null;

        if (!isVideoFilterMode) {
          if (selectedFile && (!isEdit || imageChanged)) {
            const formData = new FormData();
            formData.append("images", selectedFile);
            if (category_name) {
              const folderName = `filter/${toCamelCase(category_name)}`;
              formData.append("folderName", folderName);
            }
            const uploadResponse = await axiosInstance.post("upload/media", formData);
            finalImageUrl = uploadResponse?.data?.data?.urls[0];
            imagePayloadValue = getImagePayloadValue(finalImageUrl);
          } else if (isEdit && !imageChanged && rowData?.image) {
            imagePayloadValue = rowData.image;
          } else if (finalImageUrl) {
            imagePayloadValue = getImagePayloadValue(finalImageUrl);
          }
        }

        /** Poster path/url for video filters (stored as `videoThumbnail` + `image`) */
        let videoThumbPayload = null;
        if (isVideoFilterMode) {
          const effectiveThumbUrl =
            videoThumbInputMode === "url" && (manualThumbUrl || "").trim()
              ? manualThumbUrl.trim()
              : thumbImgUrl;
          if (thumbSelectedFile && (!isEdit || videoThumbChanged)) {
            const formData = new FormData();
            formData.append("images", thumbSelectedFile);
            if (category_name) {
              const folderName = `filter/${toCamelCase(category_name)}`;
              formData.append("folderName", folderName);
            }
            const uploadResponse = await axiosInstance.post("upload/media", formData);
            const url = uploadResponse?.data?.data?.urls[0];
            videoThumbPayload = getImagePayloadValue(url);
          } else if (isEdit && !videoThumbChanged && (rowData?.videoThumbnail || rowData?.image)) {
            videoThumbPayload = rowData.videoThumbnail || rowData.image;
          } else if (effectiveThumbUrl) {
            videoThumbPayload = getImagePayloadValue(effectiveThumbUrl);
          }
        }

        if (!packageName) {
          toast.error("Please select an app first.");
          setLoading(false);
          return;
        }

        // Flat payload — one filter belongs to one app. The legacy `appConfigs`
        // wrapper is gone; every per-app field now sits at the root. `prompt`
        // is always included so an admin can clear it back to null by
        // submitting an empty textarea.
        const normalizedPrompt =
          typeof data.prompt === "string" && data.prompt.trim().length > 0
            ? data.prompt.trim()
            : null;
        const payload = {
          name: data.name,
          prompt: normalizedPrompt,
          packageName: (packageName || "").trim(),
          categoryId: targetCategoryId,
          isEnable: data.isEnable ?? true,
          isPremium: data.isPremium ?? false,
          addRequired: Boolean(data.addRequired),
          badgeId: data.badgeId || null,
          order: orderToPayload(data.order),
          ...(isVideoFilterMode
            ? {
                type: "video",
                videoUrl: (videoUrl || "").trim(),
                ...(videoThumbPayload && {
                  videoThumbnail: videoThumbPayload,
                  image: videoThumbPayload,
                }),
              }
            : {
                type: "image",
                ...(imagePayloadValue && { image: imagePayloadValue }),
              }),
        };

        if (isEdit) {
          await axiosInstance.put(`admin/filter/update/${rowData._id}`, payload);
          toast.success("Filter update successfully");
        } else {
          await axiosInstance.post("admin/filter/add", payload);
          toast.success("Filter add successfully");
        }

        fetchData(1, 12, "");
        clear();
      } catch (error) {
        console.log(error?.message || "Failed to save filter");
        toast.error(error?.response?.data?.message || "Failed to save filter");
      } finally {
        setLoading(false);
      }
    }
  };

  const clear = () => {
    setOpen(false);
    setRowData({});
    setImgUrl(null);
    setSelectedFile(null);
    setData({ ...INITIAL_FORMDATA, selectedPackageNames: [] });
    setErrors({});
    setCategorySearch("");
    setSelectedCategoryId(category_id);
    setSelectedCategoryName(category_name);
    setCategoryDropdownOpen(false);
    setBadgeDropdownOpen(false);
    setAppDropdownOpen(false);
    setBadgeSearch("");
    setImageChanged(false);
    setOriginalImageUrl(null);
    setImageInputMode("upload");
    setManualImageUrl("");
    setVideoUrl("");
    setVideoThumbInputMode("upload");
    setThumbImgUrl(null);
    setThumbSelectedFile(null);
    setManualThumbUrl("");
    setVideoThumbChanged(false);
  };

  const applyManualUrl = () => {
    const url = (manualImageUrl || "").trim();
    if (!url) {
      setImgUrl(null);
      setSelectedFile(null);
      setImageChanged(true);
      return;
    }
    setImgUrl(url);
    setSelectedFile(null);
    setImageChanged(true);
  };

  const applyManualThumbUrl = () => {
    const url = (manualThumbUrl || "").trim();
    if (!url) {
      setThumbImgUrl(null);
      setThumbSelectedFile(null);
      setVideoThumbChanged(true);
      return;
    }
    setThumbImgUrl(url);
    setThumbSelectedFile(null);
    setVideoThumbChanged(true);
  };

  useEffect(() => {
    const modalJustOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;

    if (open && isEdit && rowData && modalJustOpened) {
      // Filter docs are flat — one filter is tied to exactly one app via
      // `packageName`. Read every field directly off `rowData`.
      const addRequiredFromApi =
        typeof rowData.addRequired === "boolean" ? rowData.addRequired : false;
      const premiumFromApi = rowData.isPremium ?? false;
      setData({
        name: rowData.name || "",
        prompt: typeof rowData.prompt === "string" ? rowData.prompt : "",
        badgeName: rowData.badgeName || "",
        badgeColor: rowData.badgeColor || "#487FFF",
        badgeId: rowData.badgeId ?? "",
        isEnable: typeof rowData.isEnable === "boolean" ? rowData.isEnable : true,
        isPremium: addRequiredFromApi ? false : premiumFromApi,
        addRequired: addRequiredFromApi,
        order: rowData.order !== null && rowData.order !== undefined ? rowData.order : "",
        packageName: rowData.packageName || packageName || "",
        selectedPackageNames: rowData.packageName ? [rowData.packageName] : [],
      });

      const videoMode =
        pageCategoryType === "video" ||
        (isEdit &&
          rowData &&
          Object.keys(rowData).length > 0 &&
          String(rowData.type || "").toLowerCase() === "video");

      if (videoMode) {
        setVideoUrl(rowData.videoUrl || "");
        const posterRaw = rowData.videoThumbnail || rowData.image;
        if (posterRaw) {
          const imageBaseUrl = process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "";
          const fullPosterUrl = getImageUrl(posterRaw, imageBaseUrl);
          setThumbImgUrl(fullPosterUrl);
          setManualThumbUrl(fullPosterUrl);
        } else {
          setThumbImgUrl(null);
          setManualThumbUrl("");
        }
        setThumbSelectedFile(null);
        setVideoThumbChanged(false);
        setVideoThumbInputMode("upload");
        setImgUrl(null);
        setOriginalImageUrl(null);
        setManualImageUrl("");
        setSelectedFile(null);
        setImageChanged(false);
      } else if (rowData.image) {
        const imageBaseUrl = process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "";
        const fullImageUrl = getImageUrl(rowData.image, imageBaseUrl);
        setImgUrl(fullImageUrl);
        setOriginalImageUrl(fullImageUrl);
        setManualImageUrl(fullImageUrl);
        setVideoUrl("");
        setThumbImgUrl(null);
        setThumbSelectedFile(null);
        setManualThumbUrl("");
        setVideoThumbChanged(false);
      } else {
        setImgUrl(null);
        setOriginalImageUrl(null);
        setManualImageUrl("");
        setVideoUrl("");
        setThumbImgUrl(null);
        setThumbSelectedFile(null);
        setManualThumbUrl("");
        setVideoThumbChanged(false);
      }
      setImageChanged(false);
    } else if (open && !isEdit && modalJustOpened) {
      setData({ ...INITIAL_FORMDATA, selectedPackageNames: [] });
      setImgUrl(null);
      setOriginalImageUrl(null);
      setImageChanged(false);
      setVideoUrl("");
      setThumbImgUrl(null);
      setThumbSelectedFile(null);
      setManualThumbUrl("");
      setVideoThumbChanged(false);
      setVideoThumbInputMode("upload");
    } else if (!open) {
      setData({ ...INITIAL_FORMDATA, selectedPackageNames: [] });
      setImgUrl(null);
      setOriginalImageUrl(null);
      setImageChanged(false);
      setVideoUrl("");
      setThumbImgUrl(null);
      setThumbSelectedFile(null);
      setManualThumbUrl("");
      setVideoThumbChanged(false);
    }

    if (open) {
      setBadgeDropdownOpen(false);
      setBadgeSearch("");
    }
  }, [isEdit, rowData, open, packageName, pageCategoryType]);

  return (
    <>
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.9; transform: scale(1.05); }
        }
      `}</style>
      <Modal
        show={open}
        centered
        size="lg"
        onHide={clear}
        aria-labelledby="categoryFilterLabel"
        aria-hidden="true"
        className="modern-modal"
      >
        <Modal.Header
          closeButton
          className="border-0 pb-0"
          style={{
            background: "linear-gradient(135deg, rgba(72,127,255,0.15) 0%, rgba(35,213,143,0.15) 100%)",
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
                  background: isVideoFilterMode
                    ? "linear-gradient(135deg, #0ea5e9, #6366f1)"
                    : "linear-gradient(135deg, #487FFF, #23D58F)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: isVideoFilterMode
                    ? "0 4px 12px rgba(14,165,233,0.35)"
                    : "0 4px 12px rgba(72,127,255,0.3)",
                }}
              >
                <Icon
                  icon={
                    isVideoFilterMode
                      ? isEdit
                        ? "mdi:video-outline"
                        : "mdi:video-plus-outline"
                      : isEdit
                        ? "mdi:pencil"
                        : "mdi:plus-circle"
                  }
                  className="text-white"
                  style={{ fontSize: "20px" }}
                />
              </div>
              <div className="flex-grow-1">
                <p
                  className="text-xs text-uppercase mb-0 fw-bold"
                  style={{ color: "#6c757d", letterSpacing: "1px" }}
                >
                  {category_name}
                  {isVideoFilterMode && (
                    <span
                      className="ms-2 badge rounded-pill"
                      style={{
                        fontSize: "10px",
                        verticalAlign: "middle",
                        background: "linear-gradient(135deg, #0ea5e9, #6366f1)",
                        color: "#fff",
                      }}
                    >
                      Video
                    </span>
                  )}
                </p>
                <h4 className="mb-0 fw-bold" style={{ color: "#2d3748", fontSize: "24px" }}>
                  {isVideoFilterMode
                    ? isEdit
                      ? "Update video filter"
                      : "Create video filter"
                    : isEdit
                      ? "Update Filter"
                      : "Create New Filter"}
                </h4>
              </div>
            </div>
          </div>
        </Modal.Header>
        <Modal.Body className="bg-light" style={{ padding: "28px", maxHeight: "70vh", overflowY: "auto" }}>
          <form onSubmit={handleSubmit}>
            {/* Premium, Visibility & Ads Required Toggles */}
            <div className="row g-3 mb-4">
              <div className="col-12 col-md-6 col-lg-4">
                <div
                  className="p-4 border-0 shadow-sm rounded-4"
                  style={{
                    background: "linear-gradient(135deg, #ffffff 0%, #f8f9ff 100%)",
                    border: "1px solid rgba(72,127,255,0.1)",
                  }}
                >
                  <div className="d-flex align-items-center justify-content-between">
                    <div className="d-flex align-items-center gap-3">
                      <div
                        style={{
                          width: "48px",
                          height: "48px",
                          borderRadius: "12px",
                          background: data.isPremium
                            ? "linear-gradient(135deg, #FFD700, #FFA500)"
                            : "linear-gradient(135deg, #e9ecef, #dee2e6)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          transition: "all 0.3s ease",
                        }}
                      >
                        <Icon icon="mdi:crown" className="text-white" style={{ fontSize: "24px" }} />
                      </div>
                      <div>
                        <label className="form-label fw-bold mb-1 text-dark" style={{ fontSize: "14px" }}>
                          Premium Filter
                        </label>
                        <p className="mb-0 text-muted" style={{ fontSize: "12px" }}>
                          {data.isPremium ? "Premium enabled" : "Standard filter"}
                        </p>
                      </div>
                    </div>
                    <div className="form-check form-switch form-switch-lg">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        role="switch"
                        id="isPremium"
                        checked={data.isPremium}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setData((prev) => ({
                            ...prev,
                            isPremium: checked,
                            addRequired: checked ? false : prev.addRequired,
                          }));
                        }}
                        style={{
                          width: "56px",
                          height: "32px",
                          cursor: "pointer",
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div className="col-12 col-md-6 col-lg-4">
                <div
                  className="p-4 border-0 shadow-sm rounded-4"
                  style={{
                    background: "linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)",
                    border: "1px solid rgba(34,197,94,0.1)",
                  }}
                >
                  <div className="d-flex align-items-center justify-content-between">
                    <div className="d-flex align-items-center gap-3">
                      <div
                        style={{
                          width: "48px",
                          height: "48px",
                          borderRadius: "12px",
                          background: data.isEnable
                            ? "linear-gradient(135deg, #23d58f, #10b981)"
                            : "linear-gradient(135deg, #f3f4f6, #e5e7eb)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          transition: "all 0.3s ease",
                        }}
                      >
                        <Icon
                          icon={data.isEnable ? "mdi:eye" : "mdi:eye-off"}
                          className="text-white"
                          style={{ fontSize: "24px" }}
                        />
                      </div>
                      <div>
                        <label className="form-label fw-bold mb-1 text-dark" style={{ fontSize: "14px" }}>
                          Visibility
                        </label>
                        <p className="mb-0 text-muted" style={{ fontSize: "12px" }}>
                          {data.isEnable ? "Visible to users" : "Hidden from users"}
                        </p>
                      </div>
                    </div>
                    <div className="form-check form-switch form-switch-lg">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        role="switch"
                        id="isEnable"
                        checked={data.isEnable}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            isEnable: e.target.checked,
                          }))
                        }
                        style={{
                          width: "56px",
                          height: "32px",
                          cursor: "pointer",
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div className="col-12 col-md-6 col-lg-4">
                <div
                  className="p-4 border-0 shadow-sm rounded-4"
                  style={{
                    background: "linear-gradient(135deg, #ffffff 0%, #fff7ed 100%)",
                    border: "1px solid rgba(249,115,22,0.15)",
                  }}
                >
                  <div className="d-flex align-items-center justify-content-between">
                    <div className="d-flex align-items-center gap-3">
                      <div
                        style={{
                          width: "48px",
                          height: "48px",
                          borderRadius: "12px",
                          background: data.addRequired
                            ? "linear-gradient(135deg, #f97316, #ea580c)"
                            : "linear-gradient(135deg, #f3f4f6, #e5e7eb)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          transition: "all 0.3s ease",
                        }}
                      >
                        <Icon icon="mdi:advertisements" className="text-white" style={{ fontSize: "24px" }} />
                      </div>
                      <div>
                        <label className="form-label fw-bold mb-1 text-dark" style={{ fontSize: "14px" }}>
                          Ads Required
                        </label>
                        <p className="mb-0 text-muted" style={{ fontSize: "12px" }}>
                          {data.addRequired ? "User must view Ads to use (mobile)" : "No Ads required"}
                        </p>
                      </div>
                    </div>
                    <div className="form-check form-switch form-switch-lg">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        role="switch"
                        id="addRequired"
                        checked={data.addRequired}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setData((prev) => ({
                            ...prev,
                            addRequired: checked,
                            isPremium: checked ? false : prev.isPremium,
                          }));
                        }}
                        style={{
                          width: "56px",
                          height: "32px",
                          cursor: "pointer",
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Multi-app select - Edit mode only */}
            {isEdit && (
              <div className="mb-4">
                <div
                  className="p-4 border-0 shadow-sm rounded-4"
                  style={{
                    background: "#ffffff",
                    border: "1px solid rgba(0,0,0,0.08)",
                  }}
                >
                  <label className="form-label fw-bold mb-2 text-dark" style={{ fontSize: "14px" }}>
                    <Icon icon="mdi:application-multiple" className="me-2" />
                    Select apps for this filter (badgeId, isPremium, isEnable, order apply to all)
                  </label>
                  <div className="position-relative">
                    <button
                      type="button"
                      className="w-100 text-start d-flex align-items-center justify-content-between border rounded-3 px-3 py-3"
                      style={{
                        minHeight: "48px",
                        background: "#f8f9fa",
                        borderColor: "#E5E7EB",
                      }}
                      onClick={() => setAppDropdownOpen(!appDropdownOpen)}
                    >
                      {data.selectedPackageNames?.length > 0 ? (
                        <span className="fw-medium text-dark">
                          {data.selectedPackageNames.length} app(s) selected
                        </span>
                      ) : (
                        <span className="text-muted">Select apps (at least one required)</span>
                      )}
                      <Icon icon={appDropdownOpen ? "mdi:chevron-up" : "mdi:chevron-down"} style={{ fontSize: "20px", color: "#9CA3AF" }} />
                    </button>
                    {appDropdownOpen && (
                      <>
                        <div className="position-fixed top-0 start-0 w-100 h-100" style={{ zIndex: 1040 }} onClick={() => setAppDropdownOpen(false)} />
                        <div
                          className="position-absolute w-100 bg-white border rounded-3 shadow-lg mt-2"
                          style={{ zIndex: 1051, maxHeight: "280px", overflow: "hidden", borderColor: "#E5E7EB" }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div style={{ overflowY: "auto", maxHeight: "280px" }} className="p-2">
                            {allApps.map((app) => {
                              const isChecked = data.selectedPackageNames?.includes(app.packageName);
                              return (
                                <div
                                  key={app._id}
                                  className="px-3 py-3 d-flex align-items-center gap-3 rounded-2"
                                  style={{
                                    cursor: "pointer",
                                    background: isChecked ? "rgba(72, 127, 255, 0.08)" : "#fff",
                                    borderBottom: "1px solid #F3F4F6",
                                  }}
                                  onClick={() => {
                                    setData((prev) => {
                                      const current = prev.selectedPackageNames || [];
                                      const next = isChecked
                                        ? current.filter((p) => p !== app.packageName)
                                        : [...current, app.packageName];
                                      return { ...prev, selectedPackageNames: next };
                                    });
                                  }}
                                >
                                  <div className="form-check mb-0" style={{ minWidth: "24px", minHeight: "24px" }}>
                                    <input
                                      type="checkbox"
                                      className="form-check-input"
                                      checked={isChecked}
                                      onChange={() => {}}
                                      style={{ cursor: "pointer", width: "18px", height: "18px" }}
                                    />
                                  </div>
                                  {app.image ? (
                                    <img
                                      src={resolveAppIconSrc(app.image, (p) => getImageUrl(p))}
                                      alt=""
                                      className="rounded"
                                      style={{ width: "32px", height: "32px", objectFit: "cover" }}
                                      {...appIconImgProps}
                                    />
                                  ) : (
                                    <div
                                      className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold"
                                      style={{ width: "32px", height: "32px", fontSize: "12px", background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)" }}
                                    >
                                      {(app.name || "?")[0]}
                                    </div>
                                  )}
                                  <div className="flex-grow-1 min-w-0">
                                    <div className="fw-semibold small">{app.name || "—"}</div>
                                    <code className="text-muted small text-truncate d-block">{app.packageName}</code>
                                  </div>
                                  {isChecked && <Icon icon="mdi:check-circle" style={{ fontSize: "20px", color: "#487FFF" }} />}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                  <div className="mt-2">
                    <label className="form-label fw-bold mb-1 text-dark" style={{ fontSize: "13px" }}>
                      Order
                    </label>
                    <input
                      type="number"
                      min={0}
                      className="form-control border-0 shadow-sm rounded-3"
                      name="order"
                      value={data.order === null || data.order === undefined ? "" : data.order}
                      onChange={(e) => setData((prev) => ({ ...prev, order: e.target.value }))}
                      placeholder="Empty = unordered (null)"
                      style={{ padding: "10px 14px", fontSize: "14px", background: "#f8f9fa" }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Category Selection */}
            <div className="mb-4">
              <div
                className="p-4 border-0 shadow-sm rounded-4"
                style={{
                  background: "#ffffff",
                  border: "1px solid rgba(0,0,0,0.08)",
                }}
              >
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <div>
                    <label className="form-label fw-bold mb-1 text-dark" style={{ fontSize: "14px" }}>
                      Assign Category
                    </label>
                    <p className="mb-0 text-muted" style={{ fontSize: "12px" }}>
                      Choose the category for this filter
                    </p>
                  </div>
                  <div
                    style={{
                      width: "40px",
                      height: "40px",
                      borderRadius: "10px",
                      background: "linear-gradient(135deg, #487FFF, #23D58F)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon icon="mdi:folder" className="text-white" style={{ fontSize: "20px" }} />
                  </div>
                </div>
                <div className="position-relative" ref={dropdownRef}>
                  <button
                    type="button"
                    className="w-100 text-start d-flex align-items-center justify-content-between border-0 rounded-3 px-3 py-3"
                    style={{
                      minHeight: "50px",
                      background: "#f8f9fa",
                      transition: "all 0.2s ease",
                      border: "2px solid transparent",
                    }}
                    onClick={() => setCategoryDropdownOpen((prev) => !prev)}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "#f0f0f0";
                      e.currentTarget.style.borderColor = "#487FFF";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "#f8f9fa";
                      e.currentTarget.style.borderColor = "transparent";
                    }}
                  >
                    <span className="fw-semibold text-dark">
                      {selectedCategoryName || "Select a category"}
                    </span>
                    <Icon
                      icon={categoryDropdownOpen ? "mdi:chevron-up" : "mdi:chevron-down"}
                      className="text-secondary"
                      style={{ fontSize: "24px" }}
                    />
                  </button>
                  {categoryDropdownOpen && (
                    <div
                      className="border-0 shadow-lg rounded-3 mt-2 p-3"
                      style={{
                        maxHeight: "280px",
                        overflow: "auto",
                        background: "#ffffff",
                        zIndex: 1000,
                      }}
                    >
                      <div className="position-sticky top-0 bg-white pb-2 mb-2" style={{ zIndex: 1001 }}>
                        <input
                          type="text"
                          className="form-control rounded-3 border-0"
                          style={{
                            background: "#f8f9fa",
                            padding: "10px 16px",
                            fontSize: "14px",
                          }}
                          placeholder="Search category..."
                          value={categorySearch}
                          onChange={(e) => setCategorySearch(e.target.value)}
                        />
                      </div>
                      <div>
                        {isCategoryLoading ? (
                          <div className="text-center py-3">
                            <div className="spinner-border spinner-border-sm text-primary" role="status">
                              <span className="visually-hidden">Loading...</span>
                            </div>
                          </div>
                        ) : filteredCategories.length ? (
                          filteredCategories.map((cat) => (
                            <button
                              type="button"
                              key={cat.id}
                              className={`w-100 text-start border-0 rounded-2 px-3 py-2 mb-1 ${
                                selectedCategoryId === cat.id ? "bg-primary text-white" : "bg-light text-dark"
                              }`}
                              style={{
                                transition: "all 0.2s ease",
                                fontSize: "14px",
                              }}
                              onClick={() => {
                                setSelectedCategoryId(cat.id);
                                setSelectedCategoryName(cat.name);
                                setCategoryDropdownOpen(false);
                                setCategorySearch("");
                              }}
                              onMouseEnter={(e) => {
                                if (selectedCategoryId !== cat.id) {
                                  e.currentTarget.style.background = "#e9ecef";
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (selectedCategoryId !== cat.id) {
                                  e.currentTarget.style.background = "#f8f9fa";
                                }
                              }}
                            >
                              {cat.name}
                            </button>
                          ))
                        ) : (
                          <p className="text-danger text-center py-2 mb-0" style={{ fontSize: "13px" }}>
                            No categories found
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Form Fields */}
            <div className="row g-3 mb-4">
              <div className="col-12 col-md-6">
                <label
                  htmlFor="name"
                  className="form-label fw-bold text-dark mb-2"
                  style={{ fontSize: "14px" }}
                >
                  Filter Name <span className="text-muted fw-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  className="form-control border-0 shadow-sm rounded-3"
                  id="name"
                  name="name"
                  placeholder="Enter filter name"
                  onChange={handleChange}
                  value={data.name}
                  style={{
                    padding: "12px 16px",
                    fontSize: "14px",
                    background: "#ffffff",
                  }}
                />
              </div>

              {/* Prompt — optional text used by prompt-style filters; null when blank */}
              <div className="col-12 col-md-6">
                <label
                  htmlFor="prompt"
                  className="form-label fw-bold text-dark mb-2 d-flex align-items-center gap-2"
                  style={{ fontSize: "14px" }}
                >
                  <Icon
                    icon="mdi:lightbulb-on-outline"
                    style={{ fontSize: "18px", color: "#f59e0b" }}
                  />
                  Prompt <span className="text-muted fw-normal">(Optional)</span>
                </label>
                <textarea
                  className="form-control border-0 shadow-sm rounded-3"
                  id="prompt"
                  name="prompt"
                  placeholder="e.g. cinematic portrait of {subject}, soft golden hour lighting"
                  onChange={handleChange}
                  value={data.prompt ?? ""}
                  rows={3}
                  style={{
                    padding: "12px 16px",
                    fontSize: "14px",
                    background: "#ffffff",
                    resize: "vertical",
                    minHeight: "48px",
                  }}
                />
                <p className="text-muted small mt-1 mb-0">
                  Leave blank for AI faceSwap filters. Set this for prompt-driven
                  filters — it&apos;s stored on the row and returned by{" "}
                  <code className="small">/user/prompt/filters</code>.
                </p>
              </div>
            </div>

            {/* Badge Selection */}
            <div className="mb-4">
              <label
                htmlFor="badgeId"
                className="form-label fw-bold text-dark mb-2"
                style={{ fontSize: "14px" }}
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
                          setData((prev) => ({ ...prev, badgeId: "", badgeName: "", badgeColor: "#487FFF" }));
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
                  className="form-control border-0 shadow-sm rounded-3 d-flex align-items-center justify-content-between"
                  style={{
                    cursor: "pointer",
                    minHeight: "48px",
                    padding: "12px 16px",
                    background: "#ffffff",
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
                            className="form-control ps-5 border-0 shadow-sm rounded-3"
                            placeholder="Search badges..."
                            value={badgeSearch}
                            onChange={(e) => setBadgeSearch(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              borderRadius: "8px",
                              fontSize: "0.875rem",
                              height: "40px",
                              background: "#f8f9fa",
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
                            setData((prev) => ({ ...prev, badgeId: "", badgeName: "", badgeColor: "#487FFF" }));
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
                                setData((prev) => ({ 
                                  ...prev, 
                                  badgeId: badge._id,
                                  badgeName: badge.name,
                                  badgeColor: badge.color
                                }));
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

            {/* Category Name (Read-only) */}
            <div className="mb-4">
              <label
                htmlFor="category_name"
                className="form-label fw-bold text-dark mb-2"
                style={{ fontSize: "14px" }}
              >
                Category Name
              </label>
              <input
                type="text"
                className="form-control border-0 shadow-sm rounded-3"
                id="category_name"
                name="category_name"
                placeholder="Category name"
                readOnly
                value={category_name}
                style={{
                  padding: "12px 16px",
                  fontSize: "14px",
                  background: "#f8f9fa",
                  cursor: "not-allowed",
                }}
              />
            </div>

            {isVideoFilterMode ? (
              <div className="mb-3">
                <div
                  className="p-3 p-md-4 rounded-4 mb-4 border-0 shadow-sm"
                  style={{
                    background: "linear-gradient(135deg, rgba(14,165,233,0.08) 0%, rgba(99,102,241,0.08) 100%)",
                    border: "1px solid rgba(14,165,233,0.25)",
                  }}
                >
                  <label className="form-label fw-bold text-dark mb-2 d-flex align-items-center gap-2" style={{ fontSize: "14px" }}>
                    <Icon icon="mdi:link-variant" style={{ fontSize: "20px", color: "#0ea5e9" }} />
                    Video URL <span className="text-danger">*</span>
                  </label>
                  <p className="text-muted small mb-2">MP4, HLS (.m3u8), or your CDN link. This is the clip users swap with.</p>
                  <input
                    type="url"
                    className="form-control border-0 shadow-sm rounded-3"
                    placeholder="https://cdn.example.com/templates/preview.mp4"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    style={{ padding: "12px 16px", fontSize: "14px", background: "#fff" }}
                  />
                  {errors["videoUrl"] && (
                    <span className="text-danger d-block mt-2" style={{ fontSize: "12px" }}>
                      {errors["videoUrl"]}
                    </span>
                  )}
                </div>

                <label className="form-label fw-bold text-dark mb-2 d-flex align-items-center gap-2" style={{ fontSize: "14px" }}>
                  <Icon icon="mdi:image-multiple-outline" style={{ fontSize: "20px", color: "#6366f1" }} />
                  Poster / video thumbnail <span className="text-danger">*</span>
                </label>
                <p className="text-muted small mb-3">Shown in the grid as the tile preview (same as API fields <code className="small">videoThumbnail</code> and list <code className="small">image</code>).</p>
                <div className="d-flex gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setVideoThumbInputMode("upload")}
                    className={`btn btn-sm ${videoThumbInputMode === "upload" ? "btn-primary" : "btn-outline-secondary"}`}
                  >
                    <Icon icon="ic:baseline-cloud-upload" className="me-1" />
                    Upload poster
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVideoThumbInputMode("url");
                      if (thumbImgUrl && !manualThumbUrl) setManualThumbUrl(thumbImgUrl);
                    }}
                    className={`btn btn-sm ${videoThumbInputMode === "url" ? "btn-primary" : "btn-outline-secondary"}`}
                  >
                    <Icon icon="mdi:link-variant" className="me-1" />
                    Poster URL
                  </button>
                </div>
                {videoThumbInputMode === "upload" ? (
                  <ImageUpload
                    imgUrl={thumbImgUrl}
                    setImgUrl={setThumbImgUrl}
                    setSelectedFile={setThumbSelectedFile}
                    categoryName={category_name}
                    isPremium={data.isPremium}
                    onImageChanged={handleVideoThumbChanged}
                  />
                ) : (
                  <div className="d-flex flex-column gap-2">
                    <input
                      type="url"
                      className="form-control"
                      placeholder="https://example.com/poster.jpg"
                      value={manualThumbUrl}
                      onChange={(e) => setManualThumbUrl(e.target.value)}
                      onBlur={() => applyManualThumbUrl()}
                    />
                    <button type="button" onClick={applyManualThumbUrl} className="btn btn-outline-primary btn-sm align-self-start">
                      <Icon icon="mdi:check" className="me-1" />
                      Use this URL
                    </button>
                    {thumbImgUrl && videoThumbInputMode === "url" && (
                      <div className="mt-2">
                        <span className="text-muted small">Preview:</span>
                        <img
                          src={thumbImgUrl}
                          alt="Poster preview"
                          className="d-block mt-1 rounded border"
                          style={{ maxWidth: "160px", maxHeight: "160px", objectFit: "cover" }}
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
                {errors["videoThumbnail"] && (
                  <div className="mt-2">
                    <span className="text-danger" style={{ fontSize: "12px" }}>
                      {errors["videoThumbnail"]}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="mb-3">
                <label className="form-label fw-bold text-dark mb-2" style={{ fontSize: "14px" }}>
                  Filter Image <span className="text-danger">*</span>
                </label>
                <div className="d-flex gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setImageInputMode("upload")}
                    className={`btn btn-sm ${imageInputMode === "upload" ? "btn-primary" : "btn-outline-secondary"}`}
                  >
                    <Icon icon="ic:baseline-cloud-upload" className="me-1" />
                    Upload image
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImageInputMode("url");
                      if (imgUrl && !manualImageUrl) setManualImageUrl(imgUrl);
                    }}
                    className={`btn btn-sm ${imageInputMode === "url" ? "btn-primary" : "btn-outline-secondary"}`}
                  >
                    <Icon icon="mdi:link-variant" className="me-1" />
                    Enter URL
                  </button>
                </div>
                {imageInputMode === "upload" ? (
                  <ImageUpload
                    imgUrl={imgUrl}
                    setImgUrl={setImgUrl}
                    setSelectedFile={setSelectedFile}
                    categoryName={category_name}
                    isPremium={data.isPremium}
                    onImageChanged={handleImageChanged}
                  />
                ) : (
                  <div className="d-flex flex-column gap-2">
                    <input
                      type="url"
                      className="form-control"
                      placeholder="https://example.com/image.jpg"
                      value={manualImageUrl}
                      onChange={(e) => setManualImageUrl(e.target.value)}
                      onBlur={() => applyManualUrl()}
                    />
                    <button type="button" onClick={applyManualUrl} className="btn btn-outline-primary btn-sm align-self-start">
                      <Icon icon="mdi:check" className="me-1" />
                      Use this URL
                    </button>
                    {imgUrl && imageInputMode === "url" && (
                      <div className="mt-2">
                        <span className="text-muted small">Preview:</span>
                        <img
                          src={imgUrl}
                          alt="Preview"
                          className="d-block mt-1 rounded"
                          style={{ maxWidth: "120px", maxHeight: "120px", objectFit: "cover" }}
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
                {errors["image"] && (
                  <div className="mt-2">
                    <span className="text-danger" style={{ fontSize: "12px" }}>
                      {errors["image"]}
                    </span>
                  </div>
                )}
              </div>
            )}
          </form>
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0" style={{ padding: "20px 28px", background: "#f8f9fa" }}>
          <button
            type="button"
            onClick={clear}
            className="btn border-0 rounded-3 px-4 py-2 fw-semibold"
            style={{
              background: "#ffffff",
              color: "#6c757d",
              minWidth: "120px",
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#f8f9fa";
              e.currentTarget.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#ffffff";
              e.currentTarget.style.transform = "translateY(0)";
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            className="btn border-0 rounded-3 px-4 py-2 fw-semibold text-white"
            disabled={loading}
            style={{
              background: loading ? "#9ca3af" : "linear-gradient(135deg, #487FFF, #23D58F)",
              minWidth: "120px",
              transition: "all 0.2s ease",
              boxShadow: loading ? "none" : "0 4px 12px rgba(72,127,255,0.3)",
            }}
            onMouseEnter={(e) => {
              if (!loading) {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 6px 16px rgba(72,127,255,0.4)";
              }
            }}
            onMouseLeave={(e) => {
              if (!loading) {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 4px 12px rgba(72,127,255,0.3)";
              }
            }}
          >
            {loading ? (
              <>
                <span
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                ></span>
                {isEdit ? "Updating..." : "Creating..."}
              </>
            ) : (
              <>
                <Icon
                  icon={isEdit ? "mdi:content-save" : "mdi:plus"}
                  className="me-2"
                  style={{ fontSize: "18px" }}
                />
                {isEdit ? "Update" : "Create"}
              </>
            )}
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default AddEditFilterModel;
