"use client";
import React, { useState, useRef } from "react";
import { Modal } from "react-bootstrap";
import { Icon } from "@iconify/react/dist/iconify.js";
import axiosInstance from "@/axiosInstance/axiosInstance";
import toast from "react-hot-toast";

function toastBulkUploadResult(apiResponse) {
  const d = apiResponse?.data?.data ?? {};
  const created = Number(d.created) || 0;
  const updated = Number(d.updated) || 0;
  const skipped = Number(d.skipped) || 0;
  const empty = Number(d.skippedEmptyImage) || 0;
  const emptyVideo = Number(d.skippedEmptyVideo) || 0;
  const dupReq = Number(d.skippedDuplicateInRequest) || 0;
  const dupDb = Number(d.skippedAlreadyExists) || 0;
  const unchanged = Number(d.skippedUnchanged) || 0;

  const skipParts = [];
  if (empty > 0) skipParts.push(`${empty} empty or invalid image URL`);
  if (emptyVideo > 0) skipParts.push(`${emptyVideo} empty or invalid video URL`);
  if (dupReq > 0) skipParts.push(`${dupReq} duplicate in list`);
  if (dupDb > 0 && unchanged === 0) skipParts.push(`${dupDb} already in this category`);
  if (unchanged > 0) skipParts.push(`${unchanged} unchanged (same video + thumbnail)`);
  const detail = skipParts.length > 0 ? ` (${skipParts.join(", ")})` : "";

  const actionParts = [];
  if (created > 0) actionParts.push(`added ${created}`);
  if (updated > 0) actionParts.push(`updated ${updated}`);
  const actionText = actionParts.length > 0 ? actionParts.join(", ") : "";

  if (!actionText && skipped > 0) {
    toast.success(`Nothing to change. ${skipped} skipped${detail}.`);
    return;
  }
  if (actionText && skipped > 0) {
    toast.success(`${actionText.charAt(0).toUpperCase() + actionText.slice(1)}. ${skipped} skipped${detail}.`);
    return;
  }
  toast.success(
    actionText
      ? `${actionText.charAt(0).toUpperCase() + actionText.slice(1)}.`
      : `Successfully added ${created} filter(s).`
  );
}

const BulkUploadFilter = ({
  open,
  setOpen,
  category_id,
  category_name,
  packageName,
  onSuccess,
  /** `video` when filters list URL has `?ctype=video` — shows video URL bulk only; image flow unchanged otherwise */
  categoryType = null,
}) => {
  const isVideoCategory = categoryType === "video" && category_id && category_id !== "all";
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [inputMode, setInputMode] = useState("upload"); // "upload" | "urls"
  const [imageUrlsText, setImageUrlsText] = useState("");
  const [addingFromUrls, setAddingFromUrls] = useState(false);
  const fileInputRef = useRef(null);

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

  const handleFileSelect = (e) => {
    if (e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      const filePreviews = files.map((file) => ({
        file,
        preview: URL.createObjectURL(file),
        name: file.name,
      }));
      setSelectedFiles((prev) => [...prev, ...filePreviews]);
    }
  };

  const removeFile = (index) => {
    const newFiles = selectedFiles.filter((_, i) => i !== index);
    // Revoke object URL to free memory
    URL.revokeObjectURL(selectedFiles[index].preview);
    setSelectedFiles(newFiles);
  };

  // For payload: if URL contains NEXT_PUBLIC_IMAGE_BASE_URL send path; otherwise send full URL
  const getImagePayloadValue = (fullUrl) => {
    if (!fullUrl) return "";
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

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      toast.error("Please select at least one image");
      return;
    }
    if (!packageName) {
      toast.error("Please select an app first (use the app switcher)");
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      // Step 1: Upload all images in one API call
      setUploadProgress(25);
      
      const formData = new FormData();
      
      // Append all images
      selectedFiles.forEach((fileItem) => {
        formData.append("images", fileItem.file);
      });
      
      // Add folderName if category_name is provided
      if (category_name) {
        const folderName = `filter/${toCamelCase(category_name)}`;
        formData.append("folderName", folderName);
      }

      setUploadProgress(50);
      
      // Call upload API once with all images (with increased timeout for bulk uploads)
      const response = await axiosInstance.post("upload/media", formData, {
        timeout: 6000000, // 60 seconds timeout for bulk uploads
      });
      const uploadedUrls = response?.data?.data?.urls || [];
      
      setUploadProgress(75);

      // Step 2: Build payload (path if URL has our base; else full URL) with packageName per document
      const payload = uploadedUrls
        .filter((url) => url)
        .map((url) => ({
          categoryId: category_id,
          image: getImagePayloadValue(url),
          ...(packageName ? { packageName } : {}),
        }));

      if (payload.length === 0) {
        toast.error("No images were uploaded successfully");
        setUploading(false);
        return;
      }

      const bulkRes = await axiosInstance.post("admin/filter/bulkUpload", payload, {
        timeout: 60000, // 60 seconds timeout for bulk uploads
      });

      setUploadProgress(100);
      toastBulkUploadResult(bulkRes);
      
      // Clean up
      selectedFiles.forEach((fileItem) => {
        URL.revokeObjectURL(fileItem.preview);
      });
      setSelectedFiles([]);
      setOpen(false);
      
      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      console.error("Bulk upload error:", error);
      const errorMessage = error?.response?.data?.message || 
                          (error?.code === 'ECONNABORTED' 
                            ? "Upload timeout. Please try uploading fewer images at once or check your internet connection."
                            : "Failed to upload filters");
      toast.error(errorMessage);
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleClose = () => {
    // Clean up object URLs
    selectedFiles.forEach((fileItem) => {
      URL.revokeObjectURL(fileItem.preview);
    });
    setSelectedFiles([]);
    setUploadProgress(0);
    setImageUrlsText("");
    setInputMode("upload");
    setOpen(false);
  };

  /**
   * Video categories: JSON `[{ "videolink": "", "thumbnailurl": "" }, ...]`,
   * legacy JSON `["https://…/video.m3u8"]`, or one video URL per line / comma-separated (any format: HLS, MP4, etc.).
   */
  const parseVideoBulkItems = (text) => {
    if (!text || !text.trim()) return [];
    const trimmed = text.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          const out = [];
          for (const item of parsed) {
            if (item && typeof item === "object" && !Array.isArray(item)) {
              const videolink = String(
                item.videolink ?? item.videoLink ?? item.videoUrl ?? ""
              ).trim();
              const thumbnailurl = String(
                item.thumbnailurl ?? item.thumbnailUrl ?? item.videoThumbnail ?? ""
              ).trim();
              if (videolink) {
                out.push({
                  videoUrl: videolink,
                  videoThumbnail: thumbnailurl || null,
                });
              }
            } else if (typeof item === "string" && item.trim()) {
              out.push({ videoUrl: item.trim(), videoThumbnail: null });
            }
          }
          return out;
        }
      } catch {
        /* fall through */
      }
    }
    return trimmed
      .split(/[\n,]+/)
      .map((s) => s.trim().replace(/^["']|["']$/g, ""))
      .filter((s) => s.length > 0)
      .map((url) => ({ videoUrl: url, videoThumbnail: null }));
  };

  // Parse textarea: JSON array ["url1","url2"], comma/newline separated, or bracket list [url1, url2]
  const parseUrlsFromText = (text) => {
    if (!text || !text.trim()) return [];
    const trimmed = text.trim();

    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) =>
              typeof item === "string" ? item.trim() : String(item ?? "").trim()
            )
            .filter((s) => s.length > 0);
        }
      } catch {
        /* fall through */
      }
      const inner = trimmed.replace(/^\[/, "").replace(/\]$/, "").trim();
      if (inner) {
        return inner
          .split(",")
          .map((s) => s.trim().replace(/^["']|["']$/g, ""))
          .filter((s) => s.length > 0);
      }
      return [];
    }

    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === "string" && parsed.trim()) return [parsed.trim()];
      } catch {
        /* fall through */
      }
    }

    return trimmed
      .split(/[\n,]+/)
      .map((s) => s.trim().replace(/^["']|["']$/g, ""))
      .filter((s) => s.length > 0);
  };

  /**
   * Image categories — prompt-style bulk shape:
   *   [
   *     { "image": "https://…/a.jpg", "prompt": "cinematic …" },
   *     { "image": "https://…/b.jpg", "prompt": "" }
   *   ]
   * Returns [] if `text` is not a JSON array of objects with an `image` field.
   * (Used in addition to the plain URL parser — plain URLs / arrays still work
   * untouched and store `prompt: null`.)
   */
  const parseImagePromptItems = (text) => {
    if (!text || !text.trim()) return [];
    const trimmed = text.trim();
    if (!trimmed.startsWith("[")) return [];
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    const out = [];
    let foundObjectWithImage = false;
    for (const item of parsed) {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const image = String(
          item.image ?? item.imageUrl ?? item.url ?? ""
        ).trim();
        if (!image) continue;
        foundObjectWithImage = true;
        const prompt = String(item.prompt ?? "").trim();
        out.push({ image, prompt });
      }
    }
    // If the JSON was just a string array, the loop above produced nothing —
    // bail out so the plain-URL parser handles it.
    return foundObjectWithImage ? out : [];
  };

  const promptRows = parseImagePromptItems(imageUrlsText);
  const hasPromptShape = promptRows.length > 0;

  const handleAddFromUrls = async () => {
    // For image categories, auto-detect the prompt-shape `[{image, prompt}]`
    // first; fall back to the plain URL parser if no such objects are present.
    const urls = isVideoCategory
      ? parseVideoBulkItems(imageUrlsText).map((r) => r.videoUrl)
      : hasPromptShape
        ? promptRows.map((r) => r.image)
        : parseUrlsFromText(imageUrlsText);
    if (urls.length === 0) {
      toast.error(
        isVideoCategory
          ? 'Paste at least one video: JSON like [{"videolink":"…","thumbnailurl":"…"}], a JSON string array, or one video URL per line (e.g. .m3u8, .mp4, hosted stream).'
          : 'Paste image URLs (one per line / comma-separated / JSON string array) OR a prompt JSON like [{"image":"…","prompt":"…"}].'
      );
      return;
    }
    if (!category_id) {
      toast.error("Category is required");
      return;
    }
    if (!packageName) {
      toast.error("Please select an app first (use the app switcher)");
      return;
    }

    setAddingFromUrls(true);
    try {
      let payload;
      if (isVideoCategory) {
        payload = parseVideoBulkItems(imageUrlsText)
          .filter((row) => row.videoUrl)
          .map((row) => {
            const v = getImagePayloadValue(row.videoUrl) || row.videoUrl;
            const t = row.videoThumbnail
              ? getImagePayloadValue(row.videoThumbnail) || row.videoThumbnail
              : "";
            return {
              categoryId: category_id,
              packageName,
              videolink: v,
              thumbnailurl: t,
            };
          });
      } else if (hasPromptShape) {
        // Prompt-style image bulk: keep `prompt` on every row; backend
        // normalizes empty strings back to null.
        payload = promptRows.map((row) => ({
          categoryId: category_id,
          packageName,
          image: getImagePayloadValue(row.image) || row.image,
          prompt: row.prompt || null,
        }));
      } else {
        // Existing AI faceSwap behavior — unchanged.
        payload = urls.map((url) => ({
          categoryId: category_id,
          image: getImagePayloadValue(url) || url,
          ...(packageName ? { packageName } : {}),
        }));
      }

      const bulkRes = await axiosInstance.post("admin/filter/bulkUpload", payload, {
        timeout: 60000,
      });

      toastBulkUploadResult(bulkRes);
      setImageUrlsText("");
      setOpen(false);
      if (onSuccess) onSuccess();
    } catch (error) {
      console.error("Bulk add from URLs error:", error);
      toast.error(error?.response?.data?.message || "Failed to add filters from URLs");
    } finally {
      setAddingFromUrls(false);
    }
  };

  return (
    <Modal
      show={open}
      onHide={handleClose}
      centered
      size="lg"
      aria-labelledby="bulkUploadFilterModalLabel"
    >
      <Modal.Header closeButton>
        <Modal.Title id="bulkUploadFilterModalLabel" className="d-flex align-items-center gap-2 flex-wrap">
          Bulk Upload Filters
          {isVideoCategory && (
            <span className="badge bg-info text-white fw-semibold" style={{ fontSize: "0.65rem" }}>
              Video category
            </span>
          )}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="overlay overlay-block cursor-default p-24">
        {isVideoCategory ? (
          <>
            <div className="mb-16">
              <p className="text-secondary-light mb-0">
                Recommended: JSON array with <code>videolink</code> and optional <code>thumbnailurl</code> per row.
                Existing filters with the same video URL get their thumbnail updated instead of being skipped. You can
                also paste one direct video URL per line (HLS <code>.m3u8</code>, <code>.mp4</code>, or any hosted link) or
                a JSON string array of URLs.
              </p>
            </div>
            <div className="mb-16">
              <label className="form-label fw-semibold">
                Video bulk JSON / URLs{" "}
                <span className="text-muted">(JSON objects, string array, or line-separated URLs)</span>
              </label>
              <textarea
                className="form-control font-monospace"
                rows={10}
                placeholder={`[
  { "videolink": "https://example.com/stream/master.m3u8", "thumbnailurl": "https://example.com/poster.jpg" },
  { "videolink": "https://cdn.example.com/clip.mp4", "thumbnailurl": "" }
]`}
                value={imageUrlsText}
                onChange={(e) => setImageUrlsText(e.target.value)}
                disabled={addingFromUrls}
                style={{ fontSize: "13px" }}
              />
              <p className="text-muted small mt-2 mb-0">
                {parseVideoBulkItems(imageUrlsText).filter((r) => r.videoUrl).length} video row(s) detected. Duplicate{" "}
                <code>videolink</code> lines in one paste are skipped.
              </p>
              <button
                type="button"
                onClick={handleAddFromUrls}
                className="btn btn-primary mt-3"
                disabled={
                  addingFromUrls ||
                  parseVideoBulkItems(imageUrlsText).filter((r) => r.videoUrl).length === 0
                }
              >
                {addingFromUrls ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                    Adding...
                  </>
                ) : (
                  <>
                    <Icon icon="mdi:video-plus-outline" className="me-2" />
                    Apply{" "}
                    {parseVideoBulkItems(imageUrlsText).filter((r) => r.videoUrl).length} video row(s)
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          <>
        <div className="mb-16">
          <p className="text-secondary-light mb-0">
            Upload multiple images or paste image URLs to add as filters for the current category and selected app.
            Duplicate image URLs (repeated in the batch or already stored for this category) are skipped without error;
            the success message shows how many were added and how many were skipped.
          </p>
        </div>

        <div className="d-flex gap-2 mb-4">
          <button
            type="button"
            onClick={() => setInputMode("upload")}
            className={`btn btn-sm ${inputMode === "upload" ? "btn-primary" : "btn-outline-secondary"}`}
          >
            <Icon icon="ic:baseline-cloud-upload" className="me-1" />
            Upload images
          </button>
          <button
            type="button"
            onClick={() => setInputMode("urls")}
            className={`btn btn-sm ${inputMode === "urls" ? "btn-primary" : "btn-outline-secondary"}`}
          >
            <Icon icon="mdi:link-variant" className="me-1" />
            Enter image URLs
          </button>
        </div>

        {inputMode === "upload" && (
          <>
        {/* File Input */}
        <div className="mb-16">
          <label
            htmlFor="bulk-upload-files"
            className="btn btn-primary d-inline-flex align-items-center gap-2"
            style={{ cursor: uploading ? "not-allowed" : "pointer" }}
          >
            <Icon icon="ic:baseline-cloud-upload" className="icon" />
            Select Images
          </label>
          <input
            id="bulk-upload-files"
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileSelect}
            ref={fileInputRef}
            disabled={uploading}
            style={{ display: "none" }}
          />
        </div>

        {/* Upload Progress */}
        {uploading && (
          <div className="mb-16">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="text-sm text-secondary-light">Uploading...</span>
              <span className="text-sm fw-semibold">{Math.round(uploadProgress)}%</span>
            </div>
            <div className="progress" style={{ height: "8px" }}>
              <div
                className="progress-bar progress-bar-striped progress-bar-animated"
                role="progressbar"
                style={{ width: `${uploadProgress}%` }}
              ></div>
            </div>
          </div>
        )}

        {/* Selected Files Preview */}
        {selectedFiles.length > 0 && (
          <div className="mb-16">
            <h6 className="text-sm fw-semibold mb-12">
              Selected Images ({selectedFiles.length})
            </h6>
            <div
              className="row g-3"
              style={{ maxHeight: "400px", overflowY: "auto" }}
            >
              {selectedFiles.map((fileItem, index) => (
                <div key={index} className="col-6 col-md-4 col-lg-3">
                  <div className="position-relative">
                    <img
                      src={fileItem.preview}
                      alt={fileItem.name}
                      className="w-100 h-auto object-fit-cover radius-8"
                      style={{ aspectRatio: "1/1", maxHeight: "120px" }}
                    />
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="position-absolute top-0 end-0 m-2 bg-danger text-white rounded-circle border-0 d-flex align-items-center justify-content-center"
                      style={{
                        width: "24px",
                        height: "24px",
                        cursor: uploading ? "not-allowed" : "pointer",
                      }}
                      disabled={uploading}
                    >
                      <Icon icon="radix-icons:cross-2" className="icon text-xs" />
                    </button>
                    <p
                      className="text-xs text-secondary-light mt-2 text-truncate"
                      style={{ maxWidth: "100%" }}
                      title={fileItem.name}
                    >
                      {fileItem.name}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
          </>
        )}

        {inputMode === "urls" && (
          <div className="mb-16">
            <label className="form-label fw-semibold d-flex align-items-center gap-2">
              Image URLs{" "}
              <span className="text-muted">
                (plain URLs OR <code>[&#123;image, prompt&#125;]</code> JSON)
              </span>
              {hasPromptShape && (
                <span
                  className="badge text-white"
                  style={{
                    background: "linear-gradient(135deg, #f59e0b 0%, #f97316 100%)",
                    fontSize: "0.65rem",
                    fontWeight: 600,
                  }}
                  title="Detected prompt-style JSON — each row has its own prompt."
                >
                  <Icon
                    icon="mdi:lightbulb-on-outline"
                    style={{ fontSize: "12px", marginRight: 4 }}
                  />
                  Prompt mode
                </span>
              )}
            </label>
            <textarea
              className="form-control font-monospace"
              rows={9}
              placeholder={`AI faceSwap (existing): plain URLs
https://example.com/image1.jpg
https://example.com/image2.jpg
or JSON: ["https://a.com/1.jpg","https://b.com/2.jpg"]

Prompt filter (new): JSON of objects
[
  { "image": "https://example.com/a.jpg", "prompt": "cinematic portrait …" },
  { "image": "https://example.com/b.jpg", "prompt": "" }
]`}
              value={imageUrlsText}
              onChange={(e) => setImageUrlsText(e.target.value)}
              disabled={addingFromUrls}
              style={{ fontSize: "13px" }}
            />
            <p className="text-muted small mt-2 mb-0">
              {hasPromptShape ? (
                <>
                  <strong>{promptRows.length}</strong> prompt row(s) detected.
                  Each row is sent as <code>&#123;image, prompt&#125;</code>; an
                  empty prompt is stored as <code>null</code>. Duplicate images
                  in the same category are skipped (same as before).
                </>
              ) : (
                <>
                  <strong>{parseUrlsFromText(imageUrlsText).length}</strong>{" "}
                  URL(s) detected. Duplicates in the list or already saved for
                  this category and app are skipped; the toast after upload
                  shows how many were added vs skipped.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={handleAddFromUrls}
              className="btn btn-primary mt-3"
              disabled={
                addingFromUrls ||
                (hasPromptShape
                  ? promptRows.length === 0
                  : parseUrlsFromText(imageUrlsText).length === 0)
              }
            >
              {addingFromUrls ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                  Adding...
                </>
              ) : hasPromptShape ? (
                <>
                  <Icon icon="mdi:lightbulb-on-outline" className="me-2" />
                  Add {promptRows.length} prompt filter(s)
                </>
              ) : (
                <>
                  <Icon icon="mdi:link-plus" className="me-2" />
                  Add {parseUrlsFromText(imageUrlsText).length} filter(s) from URLs
                </>
              )}
            </button>
          </div>
        )}
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <button
          type="button"
          onClick={handleClose}
          className="btn btn-light btn-elevate"
          disabled={uploading || addingFromUrls}
        >
          Cancel
        </button>
        {!isVideoCategory && inputMode === "upload" && (
          <button
            type="button"
            onClick={handleUpload}
            className="btn btn-primary btn-elevate"
            disabled={uploading || selectedFiles.length === 0}
          >
            {uploading ? (
              <>
                <span
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                />
                Uploading...
              </>
            ) : (
              <>
                <Icon icon="lucide:upload" className="icon me-2" />
                Upload {selectedFiles.length} Filter(s)
              </>
            )}
          </button>
        )}
      </Modal.Footer>
    </Modal>
  );
};

export default BulkUploadFilter;

