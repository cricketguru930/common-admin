"use client";

import axiosInstance from "@/axiosInstance/axiosInstance";
import React, { useEffect, useState, useMemo } from "react";
import { Modal, Collapse } from "react-bootstrap";
import { Icon } from "@iconify/react/dist/iconify.js";
import toast from "react-hot-toast";
import { getImageUrl, appIconImgProps } from "@/lib/imageUtils";
import { listWavespeedApiKeys } from "@/services/wavespeedKeysApi";
import { ACTIVITY_TYPE_OPTIONS, ALL_ACTIVITY_TYPE_KEYS } from "@/lib/activityTypes";

/** Legacy pools may store comma-separated ids — only the first is used (single key per type). */
function firstPoolId(str) {
  if (!str || typeof str !== "string") return "";
  const parts = str.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
  return parts[0] || "";
}

const DEFAULT_IMAGE_CREATION_MODEL_PROVIDERS = {
  gptImage2: "openai",
  nanoBanana2: "wavespeed",
  wan25: "wavespeed",
};

const IMAGE_CREATION_MODEL_PROVIDER_FIELDS = [
  { key: "gptImage2", label: "gpt-image-2", wavespeedOnly: false },
  { key: "nanoBanana2", label: "nano-banana-2", wavespeedOnly: true },
  { key: "wan25", label: "wan-2.5-image-edit", wavespeedOnly: true },
];

function normalizeImageCreationModelProviders(mp) {
  const src = mp && typeof mp === "object" ? mp : {};
  return {
    gptImage2: src.gptImage2 === "wavespeed" ? "wavespeed" : "openai",
    nanoBanana2: "wavespeed",
    wan25: "wavespeed",
  };
}

function filterVaultKeysBySearch(keys, q) {
  const qq = (q || "").trim().toLowerCase();
  if (!qq) return keys;
  return keys.filter(
    (k) =>
      (k.email || "").toLowerCase().includes(qq) ||
      String(k._id || "")
        .toLowerCase()
        .includes(qq)
  );
}

/**
 * Only surface vault keys that belong to this app's `packageName`. Keys with no
 * packageName are treated as **universal** (shared pool) and stay visible for every
 * app. When the admin hasn't typed a packageName yet (create-new flow) every key is
 * shown — filtering starts the moment the field has a value.
 */
function filterVaultKeysByPackage(keys, appPackageName) {
  const appPkg = String(appPackageName || "").trim();
  if (!appPkg) return keys;
  return keys.filter((k) => {
    const keyPkg = k?.packageName != null ? String(k.packageName).trim() : "";
    if (!keyPkg) return true; // universal key
    return keyPkg === appPkg;
  });
}

const AddEditAppModel = ({
  open,
  setOpen,
  rowData,
  setRowData,
  isEdit,
  fetchData,
}) => {
  const [data, setData] = useState({
    name: "",
    packageName: "",
    type: "",
    creditPoints: "",
    image: "",
    isActive: true,
    maxDailyAdImageLimit: "",
    imageService: "",
    videoService: "",
    maxStudioApiKey: "",
    wavespeedApiKey: "",
    allowDuplicateRecord: false,
    instagramCookie: "",
    redeemCode: "",
    allowedActivityTypes: [...ALL_ACTIVITY_TYPE_KEYS],
    sightengineIsEnabled: false,
    sightengineSkipAfter: "",
    sightengineApiUser: "",
    sightengineApiSecret: "",
    imageCreationIsEnabled: false,
    imageCreationModelProviders: { ...DEFAULT_IMAGE_CREATION_MODEL_PROVIDERS },
    imageCreationOpenaiApiKey: "",
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [vaultKeys, setVaultKeys] = useState([]);
  /** Single vault key id per pool type (empty = backend uses all keys for this app package). */
  const [poolImageId, setPoolImageId] = useState("");
  const [poolVideoId, setPoolVideoId] = useState("");
  const [poolKissingId, setPoolKissingId] = useState("");
  const [poolImageCreationId, setPoolImageCreationId] = useState("");
  const [poolSearchImage, setPoolSearchImage] = useState("");
  const [poolSearchVideo, setPoolSearchVideo] = useState("");
  const [poolSearchKissing, setPoolSearchKissing] = useState("");
  const [poolSearchImageCreation, setPoolSearchImageCreation] = useState("");
  /** Collapsible sections — default closed */
  const [sightengineSectionOpen, setSightengineSectionOpen] = useState(false);
  const [imageCreationSectionOpen, setImageCreationSectionOpen] = useState(false);
  const [mediaGenerationSectionOpen, setMediaGenerationSectionOpen] = useState(false);
  const [allowedActivityTypesSectionOpen, setAllowedActivityTypesSectionOpen] = useState(false);

  /** First narrow the vault to keys scoped to this app's packageName (+ universal keys),
   *  then apply the per-selector email search on top. Doing it in this order means the
   *  search results never include keys from other apps. */
  const packageScopedKeys = useMemo(
    () => filterVaultKeysByPackage(vaultKeys, data.packageName),
    [vaultKeys, data.packageName]
  );
  const filteredImageKeys = useMemo(
    () => filterVaultKeysBySearch(packageScopedKeys, poolSearchImage),
    [packageScopedKeys, poolSearchImage]
  );
  const filteredVideoKeys = useMemo(
    () => filterVaultKeysBySearch(packageScopedKeys, poolSearchVideo),
    [packageScopedKeys, poolSearchVideo]
  );
  const filteredKissingKeys = useMemo(
    () => filterVaultKeysBySearch(packageScopedKeys, poolSearchKissing),
    [packageScopedKeys, poolSearchKissing]
  );
  const filteredImageCreationKeys = useMemo(
    () => filterVaultKeysBySearch(packageScopedKeys, poolSearchImageCreation),
    [packageScopedKeys, poolSearchImageCreation]
  );

  const validateForm = () => {
    const err = {};
    if (!(data.name || "").trim()) err.name = "Please enter app name";
    if (!(data.packageName || "").trim()) err.packageName = "Please enter package name";
    const points = Number(data.creditPoints);
    if (isNaN(points) || points < 0) err.creditPoints = "Please enter a valid credit points (0 or more)";
    setErrors(err);
    return Object.keys(err).length === 0;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const toggleAllowedActivityType = (key) => {
    setData((prev) => {
      const current = Array.isArray(prev.allowedActivityTypes) ? prev.allowedActivityTypes : [];
      const next = current.includes(key)
        ? current.filter((k) => k !== key)
        : [...current, key];
      return { ...prev, allowedActivityTypes: next };
    });
  };

  const selectAllAllowedActivityTypes = () => {
    setData((prev) => ({ ...prev, allowedActivityTypes: [...ALL_ACTIVITY_TYPE_KEYS] }));
  };

  const clearAllowedActivityTypes = () => {
    setData((prev) => ({ ...prev, allowedActivityTypes: [] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setLoading(true);
    try {
      const payload = {
        name: (data.name || "").trim(),
        packageName: (data.packageName || "").trim(),
        type: (data.type || "").trim().toLowerCase() || null,
        creditPoints: Number(data.creditPoints) || 0,
        image: (data.image || "").trim() || undefined,
        isActive: Boolean(data.isActive),
        maxDailyAdImageLimit: data.maxDailyAdImageLimit === "" || data.maxDailyAdImageLimit == null ? null : Number(data.maxDailyAdImageLimit),
        imageService: data.imageService === "" || data.imageService == null ? null : data.imageService,
        videoService: data.videoService === "" || data.videoService == null ? null : data.videoService,
        maxStudioApiKey: (data.maxStudioApiKey || "").trim() || null,
        wavespeedApiKey: (data.wavespeedApiKey || "").trim() || null,
        allowDuplicateRecord: Boolean(data.allowDuplicateRecord),
        instagramCookie: (data.instagramCookie || "").trim() || null,
        redeemCode: (data.redeemCode || "").trim() || null,
        allowedActivityTypes: Array.isArray(data.allowedActivityTypes)
          ? data.allowedActivityTypes.filter((k) => ALL_ACTIVITY_TYPE_KEYS.includes(k))
          : [],
        wavespeedKeyPools: {
          imageFaceSwap: (poolImageId || "").trim() || null,
          videoFace: (poolVideoId || "").trim() || null,
          aiKissing: (poolKissingId || "").trim() || null,
          imageCreation: (poolImageCreationId || "").trim() || null,
        },
        imageCreation: {
          isEnabled: Boolean(data.imageCreationIsEnabled),
          modelProviders: normalizeImageCreationModelProviders(data.imageCreationModelProviders),
          openaiApiKey: (data.imageCreationOpenaiApiKey || "").trim() || null,
        },
        sightengine: {
          isEnabled: Boolean(data.sightengineIsEnabled),
          skipAfter:
            data.sightengineSkipAfter === "" || data.sightengineSkipAfter == null
              ? 0
              : Math.max(0, Math.floor(Number(data.sightengineSkipAfter))) || 0,
          apiUser: (data.sightengineApiUser || "").trim() || null,
          apiSecret: (data.sightengineApiSecret || "").trim() || null,
        },
      };
      if (isEdit && rowData?._id) {
        await axiosInstance.put(`admin/app/update/${rowData._id}`, payload);
        toast.success("App updated successfully");
      } else {
        await axiosInstance.post("admin/app/add", payload);
        toast.success("App created successfully");
      }
      fetchData?.();
      clear();
    } catch (error) {
      toast.error(error?.response?.data?.message || error?.message || "Failed to save app");
    } finally {
      setLoading(false);
    }
  };

  const clear = () => {
    setOpen(false);
    setRowData({});
    setData({
      name: "",
      packageName: "",
      type: "",
      creditPoints: "",
      image: "",
      isActive: true,
      maxDailyAdImageLimit: "",
      imageService: "",
      videoService: "",
      maxStudioApiKey: "",
      wavespeedApiKey: "",
      allowDuplicateRecord: false,
      instagramCookie: "",
      redeemCode: "",
      allowedActivityTypes: [...ALL_ACTIVITY_TYPE_KEYS],
      sightengineIsEnabled: false,
      sightengineSkipAfter: "",
      sightengineApiUser: "",
      sightengineApiSecret: "",
      imageCreationIsEnabled: false,
      imageCreationModelProviders: { ...DEFAULT_IMAGE_CREATION_MODEL_PROVIDERS },
      imageCreationOpenaiApiKey: "",
    });
    setVaultKeys([]);
    setPoolImageId("");
    setPoolVideoId("");
    setPoolKissingId("");
    setPoolImageCreationId("");
    setPoolSearchImage("");
    setPoolSearchVideo("");
    setPoolSearchKissing("");
    setPoolSearchImageCreation("");
    setSightengineSectionOpen(false);
    setImageCreationSectionOpen(false);
    setMediaGenerationSectionOpen(false);
    setAllowedActivityTypesSectionOpen(false);
    setErrors({});
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await listWavespeedApiKeys();
        if (!cancelled) setVaultKeys(Array.isArray(list) ? list : []);
      } catch {
        if (!cancelled) setVaultKeys([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      if (isEdit && rowData?._id) {
        const pools = rowData.wavespeedKeyPools || {};
        const se = rowData.sightengine || {};
        const ic = rowData.imageCreation || {};
        setData({
          name: rowData.name ?? "",
          packageName: rowData.packageName ?? "",
          type: rowData.type ?? "",
          creditPoints: rowData.creditPoints ?? "",
          image: rowData.image ?? "",
          isActive: rowData.isActive !== false,
          maxDailyAdImageLimit: rowData.maxDailyAdImageLimit != null ? String(rowData.maxDailyAdImageLimit) : "",
          imageService: rowData.imageService ?? "",
          videoService: rowData.videoService ?? "",
          maxStudioApiKey: rowData.maxStudioApiKey ?? "",
          wavespeedApiKey: rowData.wavespeedApiKey ?? "",
          allowDuplicateRecord: Boolean(rowData.allowDuplicateRecord),
          instagramCookie: rowData.instagramCookie ?? "",
          redeemCode: rowData.redeemCode ?? "",
          allowedActivityTypes: Array.isArray(rowData.allowedActivityTypes) && rowData.allowedActivityTypes.length
            ? rowData.allowedActivityTypes.filter((k) => ALL_ACTIVITY_TYPE_KEYS.includes(k))
            : [...ALL_ACTIVITY_TYPE_KEYS],
          sightengineIsEnabled: Boolean(se.isEnabled),
          sightengineSkipAfter: se.skipAfter != null && se.skipAfter !== "" ? String(se.skipAfter) : "",
          sightengineApiUser: se.apiUser ?? "",
          sightengineApiSecret: se.apiSecret ?? "",
          imageCreationIsEnabled: Boolean(ic.isEnabled),
          imageCreationModelProviders: normalizeImageCreationModelProviders(ic.modelProviders),
          imageCreationOpenaiApiKey: ic.openaiApiKey ?? "",
        });
        setPoolImageId(firstPoolId(pools.imageFaceSwap));
        setPoolVideoId(firstPoolId(pools.videoFace));
        setPoolKissingId(firstPoolId(pools.aiKissing));
        setPoolImageCreationId(firstPoolId(pools.imageCreation));
        setPoolSearchImage("");
        setPoolSearchVideo("");
        setPoolSearchKissing("");
        setPoolSearchImageCreation("");
      } else {
        setData({
          name: "",
          packageName: "",
          type: "",
          creditPoints: "",
          image: "",
          isActive: true,
          maxDailyAdImageLimit: "",
          imageService: "",
          videoService: "",
          maxStudioApiKey: "",
          wavespeedApiKey: "",
          allowDuplicateRecord: false,
          instagramCookie: "",
          redeemCode: "",
          allowedActivityTypes: [...ALL_ACTIVITY_TYPE_KEYS],
          sightengineIsEnabled: false,
          sightengineSkipAfter: "",
          sightengineApiUser: "",
          sightengineApiSecret: "",
          imageCreationIsEnabled: false,
          imageCreationModelProviders: { ...DEFAULT_IMAGE_CREATION_MODEL_PROVIDERS },
          imageCreationOpenaiApiKey: "",
        });
        setPoolImageId("");
        setPoolVideoId("");
        setPoolKissingId("");
        setPoolImageCreationId("");
        setPoolSearchImage("");
        setPoolSearchVideo("");
        setPoolSearchKissing("");
        setPoolSearchImageCreation("");
      }
    }
  }, [open, isEdit, rowData]);

  return (
    <>
      <style>{`
        .add-edit-app-dialog {
          max-width: min(900px, calc(100vw - 16px)) !important;
          margin: 1rem auto !important;
        }
        @media (min-width: 576px) {
          .add-edit-app-dialog {
            margin: 1.75rem auto !important;
          }
        }
        .app-ws-pools-card {
          background: linear-gradient(135deg, rgba(59, 130, 246, 0.04), rgba(99, 102, 241, 0.04));
        }
        .add-edit-app-dialog .add-edit-app-section-card {
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          align-self: stretch;
        }
        .app-ws-pool-search {
          border-radius: 8px;
          font-size: 0.8125rem;
        }
      `}</style>
      <Modal
        show={open}
        centered
        size="lg"
        onHide={clear}
        dialogClassName="add-edit-app-dialog"
        aria-labelledby="appModalLabel"
        aria-hidden="true"
      >
      <Modal.Header closeButton>
        <Modal.Title id="app-modal-title">
          {isEdit ? "Update" : "Create"} App
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="overlay overlay-block cursor-default p-24">
        <div className="card-body pt-0 pb-0">
          <div className="mb-16">
            <label className="form-label fw-semibold text-primary-light text-sm mb-8">
              App Name <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="form-control radius-8"
              name="name"
              placeholder="e.g. My App"
              value={data.name}
              onChange={handleChange}
            />
            {errors.name && (
              <span className="text-danger small">{errors.name}</span>
            )}
          </div>
          <div className="mb-16">
            <label className="form-label fw-semibold text-primary-light text-sm mb-8">
              Package Name <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="form-control radius-8"
              name="packageName"
              placeholder="e.g. com.example.app"
              value={data.packageName}
              onChange={handleChange}
            />
            {errors.packageName && (
              <span className="text-danger small">{errors.packageName}</span>
            )}
          </div>
          <div className="mb-16">
            <label className="form-label fw-semibold text-primary-light text-sm mb-8">
              Type <span className="text-muted small">(optional, for workspace grouping)</span>
            </label>
            <input
              type="text"
              className="form-control radius-8"
              name="type"
              placeholder="e.g. aifaceswap"
              value={data.type}
              onChange={handleChange}
            />
            <p className="text-muted small mb-0 mt-4">
              Apps with the same type appear under one group in Switch workspace (e.g. all face-swap apps use <code className="small">aifaceswap</code>).
            </p>
          </div>
          <div className="mb-16">
            <label className="form-label fw-semibold text-primary-light text-sm mb-8">
              Instagram session cookie <span className="text-muted small">(optional, for import)</span>
            </label>
            <textarea
              className="form-control radius-8 font-monospace"
              name="instagramCookie"
              rows={3}
              placeholder='Paste browser Cookie: csrftoken=...; sessionid=...; ds_user_id=...'
              value={data.instagramCookie}
              onChange={handleChange}
              style={{ fontSize: "0.8rem" }}
            />
            <p className="text-muted small mb-0 mt-4">
              Stored for this app. Instagram import can use it by sending <code className="small">packageName</code> on the
              source-only API. Treat like a password; clear to remove.
            </p>
          </div>
          <div className="mb-16">
            <label className="form-label fw-semibold text-primary-light text-sm mb-8">
              Credit Points <span className="text-danger">*</span>
            </label>
            <input
              type="number"
              min="0"
              className="form-control radius-8"
              name="creditPoints"
              placeholder="e.g. 10"
              value={data.creditPoints}
              onChange={handleChange}
            />
            {errors.creditPoints && (
              <span className="text-danger small">{errors.creditPoints}</span>
            )}
          </div>
          <div className="mb-16">
            <label className="form-label fw-semibold text-primary-light text-sm mb-8">
              Redeem code <span className="text-muted small">(optional, for addCreditPoints API)</span>
            </label>
            <input
              type="text"
              className="form-control radius-8 font-monospace"
              name="redeemCode"
              placeholder="e.g. APP_SECRET_2026"
              value={data.redeemCode}
              onChange={handleChange}
              autoComplete="off"
            />
            <p className="text-muted small mb-0 mt-4">
              When the mobile app sends <code className="small">redeemCode</code> with{" "}
              <code className="small">addCreditPoints</code>, it must match this value for the app&apos;s package name.
              Leave empty to skip redeem validation.
            </p>
          </div>
          <div
            className="mb-16 p-16 radius-12 border add-edit-app-section-card"
            style={{ background: "rgba(202, 138, 4, 0.05)" }}
          >
            <button
              type="button"
              className="w-100 border-0 bg-transparent text-start p-0 d-flex align-items-center justify-content-between gap-8"
              onClick={() => setAllowedActivityTypesSectionOpen((v) => !v)}
              aria-expanded={allowedActivityTypesSectionOpen}
              id="app-modal-allowed-activity-types-toggle"
            >
              <span className="d-inline-flex align-items-center gap-2 min-w-0">
                <span
                  className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: 40,
                    height: 40,
                    background: "linear-gradient(135deg, rgba(202,138,4,0.14), rgba(234,179,8,0.1))",
                  }}
                  aria-hidden
                >
                  <Icon icon="mdi:history" className="text-xl" style={{ color: "#CA8A04" }} />
                </span>
                <span className="fw-bold text-primary-light">Allowed activity types</span>
              </span>
              <Icon
                icon={allowedActivityTypesSectionOpen ? "mdi:chevron-up" : "mdi:chevron-down"}
                className="text-secondary-light flex-shrink-0 text-xl"
                aria-hidden
              />
            </button>
            <Collapse in={allowedActivityTypesSectionOpen}>
              <div id="app-modal-allowed-activity-types-body" className="mt-12">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-8">
                  <p className="text-muted small mb-0">
                    Choose which activities this app can show in the admin activity graph. Leave empty to allow all types.
                  </p>
                  <div className="d-flex align-items-center gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={selectAllAllowedActivityTypes}
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={clearAllowedActivityTypes}
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="row g-2">
                  {ACTIVITY_TYPE_OPTIONS.map((opt) => {
                    const checked = (data.allowedActivityTypes || []).includes(opt.key);
                    return (
                      <div className="col-12 col-sm-6" key={opt.key}>
                        <label
                          className="d-flex align-items-center gap-2 px-12 py-8 radius-8 border w-100"
                          style={{
                            cursor: "pointer",
                            background: checked ? "rgba(59, 130, 246, 0.06)" : "#fff",
                            borderColor: checked ? "rgba(59, 130, 246, 0.35)" : "#e2e8f0",
                          }}
                        >
                          <input
                            type="checkbox"
                            className="form-check-input m-0"
                            checked={checked}
                            onChange={() => toggleAllowedActivityType(opt.key)}
                          />
                          <Icon icon={opt.icon} style={{ color: opt.color, fontSize: 18 }} />
                          <span className="small fw-medium" style={{ color: "#334155" }}>
                            {opt.label}
                          </span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Collapse>
          </div>
          <div className="mb-16">
            <label className="form-label fw-semibold text-primary-light text-sm mb-8">
              Max daily ad images <span className="text-muted small">(per user, empty = unlimited)</span>
            </label>
            <input
              type="number"
              min="0"
              className="form-control radius-8"
              name="maxDailyAdImageLimit"
              placeholder="Unlimited"
              value={data.maxDailyAdImageLimit}
              onChange={handleChange}
            />
          </div>
          <div
            className="mb-16 p-16 radius-12 border add-edit-app-section-card"
            style={{ background: "rgba(72, 127, 255, 0.04)" }}
          >
            <button
              type="button"
              className="w-100 border-0 bg-transparent text-start p-0 d-flex align-items-center justify-content-between gap-8"
              onClick={() => setImageCreationSectionOpen((v) => !v)}
              aria-expanded={imageCreationSectionOpen}
              id="app-modal-image-creation-toggle"
            >
              <span className="d-inline-flex align-items-center gap-2 min-w-0">
                <span
                  className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: 40,
                    height: 40,
                    background: "linear-gradient(135deg, rgba(72,127,255,0.12), rgba(99,102,241,0.1))",
                  }}
                  aria-hidden
                >
                  <Icon icon="mdi:image-edit-outline" className="text-primary text-xl" />
                </span>
                <span className="fw-bold text-primary-light">Image creation (prompt edit)</span>
              </span>
              <Icon
                icon={imageCreationSectionOpen ? "mdi:chevron-up" : "mdi:chevron-down"}
                className="text-secondary-light flex-shrink-0 text-xl"
                aria-hidden
              />
            </button>
            <Collapse in={imageCreationSectionOpen}>
              <div id="app-modal-image-creation-body" className="mt-12">
                <div className="mb-12">
                  <div className="form-switch switch-primary d-flex align-items-center">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      role="switch"
                      id="imageCreationIsEnabled"
                      name="imageCreationIsEnabled"
                      checked={data.imageCreationIsEnabled}
                      onChange={handleChange}
                      style={{ width: "3rem", height: "1.5rem", cursor: "pointer" }}
                    />
                    <label
                      className="form-check-label fw-semibold text-primary-light text-sm ms-3"
                      htmlFor="imageCreationIsEnabled"
                      style={{ cursor: "pointer", userSelect: "none" }}
                    >
                      Enable image creation for this app
                    </label>
                  </div>
                </div>
                <div className="mb-12">
                  <label className="form-label fw-semibold text-primary-light text-sm mb-8">
                    Model providers
                  </label>
                  <div className="d-flex flex-column gap-3">
                    {IMAGE_CREATION_MODEL_PROVIDER_FIELDS.map(({ key, label, wavespeedOnly }) => (
                      <div key={key}>
                        <label className="form-label text-muted small mb-4">{label}</label>
                        {wavespeedOnly ? (
                          <input
                            type="text"
                            className="form-control radius-8"
                            value="Wavespeed (vault key pool)"
                            readOnly
                            disabled
                          />
                        ) : (
                          <select
                            className="form-select radius-8"
                            value={data.imageCreationModelProviders?.[key] || DEFAULT_IMAGE_CREATION_MODEL_PROVIDERS[key]}
                            onChange={(e) =>
                              setData((prev) => ({
                                ...prev,
                                imageCreationModelProviders: {
                                  ...prev.imageCreationModelProviders,
                                  [key]: e.target.value,
                                },
                              }))
                            }
                          >
                            <option value="openai">OpenAI (direct API key)</option>
                            <option value="wavespeed">Wavespeed (vault key pool)</option>
                          </select>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                {data.imageCreationModelProviders?.gptImage2 === "openai" ? (
                  <div className="mb-0">
                    <label className="form-label fw-semibold text-primary-light text-sm mb-8">
                      OpenAI API key <span className="text-muted small">(optional — else env fallback)</span>
                    </label>
                    <input
                      type="password"
                      className="form-control radius-8 font-monospace"
                      style={{ fontSize: "0.85rem" }}
                      name="imageCreationOpenaiApiKey"
                      placeholder="sk-..."
                      value={data.imageCreationOpenaiApiKey}
                      onChange={handleChange}
                      autoComplete="new-password"
                    />
                  </div>
                ) : null}
                {["gptImage2", "nanoBanana2", "wan25"].some(
                  (k) => data.imageCreationModelProviders?.[k] === "wavespeed"
                ) ? (
                <div className="mb-0 mt-12">
                  <label className="form-label fw-semibold text-primary-light text-sm mb-8">
                    Wavespeed vault key (image creation pool)
                  </label>
                  {packageScopedKeys.length === 0 ? (
                      <p className="text-secondary-light small mb-0">
                        Add keys under <strong>WaveSpeed API keys</strong> first.
                      </p>
                    ) : (
                      <>
                        <input
                          type="search"
                          className="form-control form-control-sm app-ws-pool-search mb-8"
                          placeholder="Search by email…"
                          value={poolSearchImageCreation}
                          onChange={(e) => setPoolSearchImageCreation(e.target.value)}
                        />
                        <select
                          className="form-select form-select-sm radius-8"
                          value={(poolImageCreationId || "").trim()}
                          onChange={(e) => setPoolImageCreationId(e.target.value)}
                        >
                          <option value="">None — auto (all keys for package)</option>
                          {filteredImageCreationKeys.map((k) => {
                            const id = String(k._id);
                            const bal = k.credits != null ? `$${Number(k.credits).toFixed(2)}` : "—";
                            return (
                              <option key={id} value={id}>
                                {(k.email || id).slice(0, 48)} · {bal}
                              </option>
                            );
                          })}
                        </select>
                      </>
                    )}
                </div>
                ) : null}
              </div>
            </Collapse>
          </div>
          <div
            className="mb-16 p-16 radius-12 border add-edit-app-section-card"
            style={{ background: "rgba(239, 68, 68, 0.04)" }}
          >
            <button
              type="button"
              className="w-100 border-0 bg-transparent text-start p-0 d-flex align-items-center justify-content-between gap-8"
              onClick={() => setSightengineSectionOpen((v) => !v)}
              aria-expanded={sightengineSectionOpen}
              id="app-modal-sightengine-toggle"
            >
              <span className="d-inline-flex align-items-center gap-2 min-w-0">
                <span
                  className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: 40,
                    height: 40,
                    background: "linear-gradient(135deg, rgba(239,68,68,0.12), rgba(251,113,133,0.1))",
                  }}
                  aria-hidden
                >
                  <Icon icon="mdi:shield-alert-outline" className="text-danger text-xl" />
                </span>
                <span className="fw-bold text-primary-light">Sightengine — user nudity scan</span>
              </span>
              <Icon
                icon={sightengineSectionOpen ? "mdi:chevron-up" : "mdi:chevron-down"}
                className="text-secondary-light flex-shrink-0 text-xl"
                aria-hidden
              />
            </button>
            <Collapse in={sightengineSectionOpen}>
              <div id="app-modal-sightengine-body" className="mt-12">
                <div className="mb-12">
                  <div className="form-switch switch-primary d-flex align-items-center">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      role="switch"
                      id="sightengineIsEnabled"
                      name="sightengineIsEnabled"
                      checked={data.sightengineIsEnabled}
                      onChange={handleChange}
                      style={{ width: "3rem", height: "1.5rem", cursor: "pointer" }}
                    />
                    <label
                      className="form-check-label fw-semibold text-primary-light text-sm ms-3"
                      htmlFor="sightengineIsEnabled"
                      style={{ cursor: "pointer", userSelect: "none" }}
                    >
                      Enable Sightengine nudity checks
                    </label>
                  </div>
                </div>
                <div className="mb-12">
                  <label className="form-label fw-semibold text-primary-light text-sm mb-8">
                    Skip check after N image generations <span className="text-muted small">(0 = never skip)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="form-control radius-8"
                    name="sightengineSkipAfter"
                    placeholder="e.g. 5"
                    value={data.sightengineSkipAfter}
                    onChange={handleChange}
                  />
                </div>
                <div className="mb-12">
                  <label className="form-label fw-semibold text-primary-light text-sm mb-8">
                    Sightengine API user <span className="text-muted small">(optional)</span>
                  </label>
                  <input
                    type="text"
                    className="form-control radius-8 font-monospace"
                    style={{ fontSize: "0.85rem" }}
                    name="sightengineApiUser"
                    placeholder="Overrides .env when set"
                    value={data.sightengineApiUser}
                    onChange={handleChange}
                    autoComplete="off"
                  />
                </div>
                <div className="mb-0">
                  <label className="form-label fw-semibold text-primary-light text-sm mb-8">
                    Sightengine API secret <span className="text-muted small">(optional)</span>
                  </label>
                  <input
                    type="password"
                    className="form-control radius-8 font-monospace"
                    style={{ fontSize: "0.85rem" }}
                    name="sightengineApiSecret"
                    placeholder="Overrides .env when set"
                    value={data.sightengineApiSecret}
                    onChange={handleChange}
                    autoComplete="new-password"
                  />
                </div>
              </div>
            </Collapse>
          </div>
          <div className="mb-16 p-16 radius-12 border app-ws-pools-card add-edit-app-section-card">
            <button
              type="button"
              className="w-100 border-0 bg-transparent text-start p-0 d-flex align-items-center justify-content-between gap-8"
              onClick={() => setMediaGenerationSectionOpen((v) => !v)}
              aria-expanded={mediaGenerationSectionOpen}
              id="app-modal-media-gen-toggle"
            >
              <span className="d-inline-flex align-items-center gap-2 min-w-0">
                <span
                  className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: 40,
                    height: 40,
                    background: "linear-gradient(135deg, rgba(14,165,233,0.15), rgba(99,102,241,0.15))",
                  }}
                  aria-hidden
                >
                  <Icon icon="mdi:tune-vertical" className="text-primary-600 text-xl" />
                </span>
                <span className="fw-bold text-primary-light">Media generation settings</span>
              </span>
              <Icon
                icon={mediaGenerationSectionOpen ? "mdi:chevron-up" : "mdi:chevron-down"}
                className="text-secondary-light flex-shrink-0 text-xl"
                aria-hidden
              />
            </button>
            <Collapse in={mediaGenerationSectionOpen}>
              <div id="app-modal-media-gen-body" className="mt-12">
                <div className="mb-16">
                  <label className="form-label fw-semibold text-primary-light text-sm mb-8">
                    Image face swap provider <span className="text-muted small">(empty = MaxStudio)</span>
                  </label>
                  <select
                    className="form-select radius-8"
                    name="imageService"
                    value={data.imageService}
                    onChange={handleChange}
                  >
                    <option value="">Default (MaxStudio)</option>
                    <option value="maxstudio">MaxStudio</option>
                    <option value="wavespeed">Wavespeed</option>
                  </select>
                </div>
                <div className="mb-16">
                  <label className="form-label fw-semibold text-primary-light text-sm mb-8">
                    Video face swap provider <span className="text-muted small">(future; empty = not set)</span>
                  </label>
                  <select
                    className="form-select radius-8"
                    name="videoService"
                    value={data.videoService}
                    onChange={handleChange}
                  >
                    <option value="">Not set</option>
                    <option value="maxstudio">MaxStudio</option>
                    <option value="wavespeed">Wavespeed</option>
                  </select>
                </div>
                <div className="mb-16">
                  <label className="form-label fw-semibold text-primary-light text-sm mb-8">
                    MaxStudio API key <span className="text-muted small">(optional, else env fallback)</span>
                  </label>
                  <input
                    type="text"
                    className="form-control radius-8"
                    name="maxStudioApiKey"
                    placeholder="e.g. your-maxstudio-api-key"
                    value={data.maxStudioApiKey}
                    onChange={handleChange}
                  />
                </div>
                <div className="mb-16">
                  <label className="form-label fw-semibold text-primary-light text-sm mb-8">
                    Wavespeed API key <span className="text-muted small">(optional legacy fallback)</span>
                  </label>
                  <input
                    type="text"
                    className="form-control radius-8"
                    name="wavespeedApiKey"
                    placeholder="Single raw key — prefer vault pools below"
                    value={data.wavespeedApiKey}
                    onChange={handleChange}
                  />
                </div>

                <div className="d-flex align-items-center gap-2 mb-12 pt-4 border-top">
                  <Icon icon="mdi:key-chain-variant" className="text-primary-600 flex-shrink-0" />
                  <span className="fw-semibold text-primary-light text-sm">WaveSpeed keys (one per type)</span>
                </div>

            {vaultKeys.length === 0 ? (
              <p className="text-secondary-light small mb-0">
                No keys in the vault yet. Add keys under <strong>WaveSpeed API keys</strong>.
              </p>
            ) : packageScopedKeys.length === 0 ? (
              <p className="text-secondary-light small mb-0">
                No vault keys are scoped to{" "}
                <code className="small">{String(data.packageName || "").trim() || "this package"}</code>. Add a key
                under <strong>WaveSpeed API keys</strong> and set its package name, or leave the key&apos;s package
                blank to make it universal.
              </p>
            ) : (
              <div className="row g-3">
                {[
                  {
                    title: "Image face swap",
                    subtitle: "~$0.01 min balance",
                    icon: "mdi:image-multiple-outline",
                    value: poolImageId,
                    setValue: setPoolImageId,
                    search: poolSearchImage,
                    setSearch: setPoolSearchImage,
                    filtered: filteredImageKeys,
                  },
                  {
                    title: "Video face swap",
                    subtitle: "~$0.15+ (by length)",
                    icon: "mdi:video-outline",
                    value: poolVideoId,
                    setValue: setPoolVideoId,
                    search: poolSearchVideo,
                    setSearch: setPoolSearchVideo,
                    filtered: filteredVideoKeys,
                  },
                  {
                    title: "AI kissing",
                    subtitle: "~$0.30 min balance",
                    icon: "mdi:heart-outline",
                    value: poolKissingId,
                    setValue: setPoolKissingId,
                    search: poolSearchKissing,
                    setSearch: setPoolSearchKissing,
                    filtered: filteredKissingKeys,
                  },
                ].map((col) => {
                  const sel = (col.value || "").trim();
                  const missingFromFilter = sel && !col.filtered.some((k) => String(k._id) === sel);
                  const selectedKey = vaultKeys.find((k) => String(k._id) === sel);
                  return (
                    <div key={col.title} className="col-12 col-lg-4">
                      <div className="border rounded-3 p-12 h-100 bg-base d-flex flex-column">
                        <div className="d-flex align-items-center gap-2 mb-6">
                          <Icon icon={col.icon} className="text-primary-600" />
                          <span className="fw-semibold text-sm text-primary-light">{col.title}</span>
                        </div>
                        <p className="text-muted text-xs mb-8">{col.subtitle}</p>
                        <input
                          type="search"
                          className="form-control form-control-sm app-ws-pool-search mb-8"
                          placeholder="Search by email…"
                          value={col.search}
                          onChange={(e) => col.setSearch(e.target.value)}
                          aria-label={`Search keys for ${col.title}`}
                        />
                        <select
                          className="form-select form-select-sm radius-8 flex-grow-1"
                          value={sel}
                          onChange={(e) => col.setValue(e.target.value)}
                          aria-label={col.title}
                        >
                          <option value="">None — auto (all keys for package)</option>
                          {missingFromFilter && selectedKey && (
                            <option value={sel}>
                              Current: {selectedKey.email || sel}{" "}
                              {selectedKey.credits != null ? `($${Number(selectedKey.credits).toFixed(2)})` : ""}
                            </option>
                          )}
                          {col.filtered.map((k) => {
                            const id = String(k._id);
                            const bal = k.credits != null ? `$${Number(k.credits).toFixed(2)}` : "—";
                            return (
                              <option key={id} value={id}>
                                {(k.email || id).slice(0, 48)}
                                {k.email && k.email.length > 48 ? "…" : ""} · {bal}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
              </div>
            </Collapse>
          </div>

          <div className="mb-16">
            <div className="form-switch switch-primary d-flex align-items-center">
              <input
                className="form-check-input"
                type="checkbox"
                role="switch"
                id="allowDuplicateRecord"
                name="allowDuplicateRecord"
                checked={data.allowDuplicateRecord}
                onChange={handleChange}
                style={{ width: "3rem", height: "1.5rem", cursor: "pointer" }}
              />
              <label
                className="form-check-label fw-semibold text-primary-light text-sm ms-3"
                htmlFor="allowDuplicateRecord"
                style={{ cursor: "pointer", userSelect: "none" }}
              >
                Allow duplicate record
              </label>
            </div>
          </div>
          <div className="mb-16">
            <label className="form-label fw-semibold text-primary-light text-sm mb-8">
              Image URL <span className="text-muted small">(Optional)</span>
            </label>
            <input
              type="url"
              className="form-control radius-8"
              name="image"
              placeholder="https://example.com/image.jpg"
              value={data.image}
              onChange={handleChange}
            />
            {data.image && (
              <div className="mt-2">
                <img
                  src={
                    String(data.image).trim().startsWith("http")
                      ? String(data.image).trim()
                      : getImageUrl(data.image)
                  }
                  alt="Preview"
                  className="rounded"
                  style={{ maxWidth: "80px", maxHeight: "80px", objectFit: "cover" }}
                  {...appIconImgProps}
                  onError={(e) => {
                    e.target.style.display = "none";
                  }}
                />
              </div>
            )}
          </div>
          <div className="mb-0">
            <div className="form-switch switch-primary d-flex align-items-center">
              <input
                className="form-check-input"
                type="checkbox"
                role="switch"
                id="appIsActive"
                name="isActive"
                checked={data.isActive}
                onChange={handleChange}
                style={{ width: "3rem", height: "1.5rem", cursor: "pointer" }}
              />
              <label
                className="form-check-label fw-semibold text-primary-light text-sm ms-3"
                htmlFor="appIsActive"
                style={{ cursor: "pointer", userSelect: "none" }}
              >
                Active
              </label>
            </div>
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <button type="button" onClick={clear} className="btn btn-light btn-elevate">
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="btn btn-primary btn-elevate"
          disabled={loading}
        >
          {loading ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" />
              {isEdit ? "Updating..." : "Creating..."}
            </>
          ) : (
            isEdit ? "Update" : "Create"
          )}
        </button>
      </Modal.Footer>
      </Modal>
    </>
  );
};

export default AddEditAppModel;
