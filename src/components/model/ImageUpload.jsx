"use client";
import { Icon } from "@iconify/react/dist/iconify.js";
import { useEffect, useRef, useState } from "react";
import ImageCropModal from "./ImageCropModal";

const ImageUpload = ({ imgUrl, setImgUrl, setSelectedFile, categoryName, isPremium = false, onImageChanged }) => {
  const [imagePreview, setImagePreview] = useState(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [imageToCrop, setImageToCrop] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files.length) {
      let file = e.target.files[0];
      const src = URL.createObjectURL(file);
      setImagePreview(src);
      // Open crop modal for new images
      setImageToCrop(src);
      setCropModalOpen(true);
    }
  };

  const handleImageClick = () => {
    // Open crop modal when clicking on existing image
    if (imagePreview) {
      setImageToCrop(imagePreview);
      setCropModalOpen(true);
    }
  };

  const handleCropComplete = (croppedFile) => {
    // Create preview URL from cropped file
    const croppedPreview = URL.createObjectURL(croppedFile);
    setImagePreview(croppedPreview);
    
    // Store the cropped file for upload
    if (setSelectedFile) {
      setSelectedFile(croppedFile);
    }
    
    // Notify parent that image was changed
    if (onImageChanged) {
      onImageChanged(true);
    }
    
    setCropModalOpen(false);
    setImageToCrop(null);
  };

  const removeImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setImgUrl(null);
    if (setSelectedFile) {
      setSelectedFile(null);
    }
    // Notify parent that image was removed
    if (onImageChanged) {
      onImageChanged(false);
    }
  };

  useEffect(() => {
    if (imgUrl) {
      setImagePreview(imgUrl);
    }
  }, [imgUrl]);

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  return (
    <div className="upload-image-wrapper d-flex align-items-center gap-3">
      {/* Image preview section */}
      {imagePreview ? (
        <div className="uploaded-img position-relative h-120-px w-120-px border input-form-light radius-8 overflow-hidden border-dashed bg-neutral-50 shadow-sm">
          {/* Premium Badge */}
          {isPremium && (
            <div
              className="position-absolute top-0 start-0 z-2 m-2"
              style={{
                background: "linear-gradient(135deg, #FFD700 0%, #FFA500 100%)",
                borderRadius: "6px",
                padding: "4px 8px",
                boxShadow: "0 2px 8px rgba(255, 215, 0, 0.4)",
                animation: "pulse 2s ease-in-out infinite",
              }}
            >
              <div className="d-flex align-items-center gap-1">
                <Icon
                  icon="mdi:crown"
                  className="text-xs"
                  style={{ color: "#fff", fontSize: "12px" }}
                />
                <span
                  className="fw-bold text-xs"
                  style={{ color: "#fff", fontSize: "10px", lineHeight: "1" }}
                >
                  PREMIUM
                </span>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={removeImage}
            className="uploaded-img__remove position-absolute top-0 end-0 z-3 text-2xxl line-height-1 me-2 mt-2 d-flex align-items-center justify-content-center"
            style={{
              width: "24px",
              height: "24px",
              borderRadius: "50%",
              backgroundColor: "rgba(255, 255, 255, 0.9)",
              backdropFilter: "blur(4px)",
              transition: "all 0.2s ease",
            }}
            aria-label="Remove uploaded image"
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = "rgba(220, 53, 69, 0.9)";
              e.currentTarget.style.transform = "scale(1.1)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.9)";
              e.currentTarget.style.transform = "scale(1)";
            }}
          >
            <Icon
              icon="radix-icons:cross-2"
              className="text-sm"
              style={{ color: "#dc3545" }}
            ></Icon>
          </button>
          <img
            id="uploaded-img__preview"
            className="w-100 h-100 object-fit-cover"
            src={imagePreview}
            alt="Preview"
            onClick={handleImageClick}
            style={{
              cursor: "pointer",
              transition: "transform 0.2s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "scale(1.05)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "scale(1)";
            }}
            title="Click to crop image"
          />
          {/* Crop Icon Overlay */}
          <div
            className="position-absolute bottom-0 start-0 m-2 d-flex align-items-center justify-content-center"
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              background: "rgba(72, 127, 255, 0.9)",
              backdropFilter: "blur(4px)",
              cursor: "pointer",
              transition: "all 0.2s ease",
            }}
            onClick={handleImageClick}
            title="Crop image"
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(72, 127, 255, 1)";
              e.currentTarget.style.transform = "scale(1.1)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "rgba(72, 127, 255, 0.9)";
              e.currentTarget.style.transform = "scale(1)";
            }}
          >
            <Icon
              icon="mdi:crop"
              className="text-white"
              style={{ fontSize: "18px" }}
            />
          </div>
        </div>
      ) : (
        <label
          className="upload-file h-120-px w-120-px border input-form-light radius-8 overflow-hidden border-dashed bg-neutral-50 bg-hover-neutral-200 d-flex align-items-center flex-column justify-content-center gap-1 cursor-pointer transition-all"
          htmlFor="upload-file"
          style={{
            transition: "all 0.3s ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = "#487FFF";
            e.currentTarget.style.backgroundColor = "#f8f9ff";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = "";
            e.currentTarget.style.backgroundColor = "";
          }}
        >
          <Icon
            icon="solar:camera-outline"
            className="text-xl text-secondary-light"
          ></Icon>
          <span className="fw-semibold text-secondary-light text-sm">Upload</span>
        </label>
      )}

      {/* Always render the input, but hide it */}
      <input
        id="upload-file"
        type="file"
        onChange={handleFileChange}
        hidden
        ref={fileInputRef}
        accept="image/*" // Optional: restrict to image files
      />

      {/* Crop Modal */}
      <ImageCropModal
        open={cropModalOpen}
        setOpen={setCropModalOpen}
        imageSrc={imageToCrop}
        onCropComplete={handleCropComplete}
        aspectRatio={9/16} // 9:16 aspect ratio (vertical/portrait)
      />
    </div>
  );
};

export default ImageUpload;
