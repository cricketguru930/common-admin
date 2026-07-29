"use client";
import React, { useState, useCallback, useRef, useEffect } from "react";
import ReactCrop from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Modal } from "react-bootstrap";
import { Icon } from "@iconify/react";
import getCroppedImg from "./cropImage";
import toast from "react-hot-toast";

const ImageCropModal = ({ open, setOpen, imageSrc, onCropComplete, aspectRatio = 9/16 }) => {
  const [crop, setCrop] = useState({ 
    unit: "%", 
    width: 90, 
    height: 90, 
    x: 5, 
    y: 5 
  });
  const [completedCrop, setCompletedCrop] = useState(null);
  const [cropping, setCropping] = useState(false);
  const imgRef = useRef(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [lockAspectRatio, setLockAspectRatio] = useState(false); // Start with free resizing enabled

  // Reset state when modal opens
  useEffect(() => {
    if (open && imageSrc) {
      const initialCrop = {
        unit: "%",
        width: 90,
        height: 90,
        x: 5,
        y: 5,
      };
      if (lockAspectRatio && aspectRatio) {
        initialCrop.aspect = aspectRatio;
      }
      setCrop(initialCrop);
      setCompletedCrop(null);
      setCropping(false);
      setImageLoaded(false);
    }
  }, [open, imageSrc, aspectRatio, lockAspectRatio]);

  const onImageLoaded = useCallback((e) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    
    let cropWidth, cropHeight;
    
    if (lockAspectRatio && aspectRatio) {
      // Calculate crop size based on aspect ratio
      const imageAspect = naturalWidth / naturalHeight;
      const targetAspect = aspectRatio;
      
      if (imageAspect > targetAspect) {
        // Image is wider than target aspect - fit height
        cropHeight = 80; // 80% of image height
        cropWidth = (cropHeight * targetAspect * naturalHeight) / naturalWidth;
      } else {
        // Image is taller than target aspect - fit width
        cropWidth = 80; // 80% of image width
        cropHeight = (cropWidth * naturalWidth) / (targetAspect * naturalHeight);
      }
    } else {
      // Free resizing - use square crop
      const cropSize = Math.min(naturalWidth, naturalHeight) * 0.8;
      cropWidth = (cropSize / naturalWidth) * 100;
      cropHeight = (cropSize / naturalHeight) * 100;
    }
    
    // Ensure all values are defined and valid
    const finalCrop = {
      unit: "%",
      width: cropWidth || 80,
      height: cropHeight || 80,
      x: ((100 - (cropWidth || 80)) / 2) || 10,
      y: ((100 - (cropHeight || 80)) / 2) || 10,
    };
    
    // Add aspect ratio only if lock is enabled
    if (lockAspectRatio && aspectRatio) {
      finalCrop.aspect = aspectRatio;
    }
    
    setCrop(finalCrop);
    setImageLoaded(true);
    imgRef.current = e.currentTarget;
  }, [aspectRatio, lockAspectRatio]);

  const onCropChange = useCallback((crop, percentCrop) => {
    setCrop(percentCrop);
  }, []);

  const handleCropComplete = useCallback((crop, percentCrop) => {
    setCompletedCrop(percentCrop);
  }, []);

  const handleCrop = async () => {
    if (!completedCrop || !imgRef.current || !imageSrc) {
      toast.error("Please select an area to crop");
      return;
    }

    setCropping(true);
    try {
      const croppedImage = await getCroppedImg(imgRef.current, completedCrop);
      onCropComplete(croppedImage);
      setOpen(false);
      toast.success("Image cropped successfully");
    } catch (error) {
      console.error("Error cropping image:", error);
      toast.error(error?.message || "Failed to crop image. Please try again.");
    } finally {
      setCropping(false);
    }
  };

  const handleCancel = () => {
    setOpen(false);
    const resetCrop = {
      unit: "%",
      width: 90,
      height: 90,
      x: 5,
      y: 5,
    };
    if (lockAspectRatio && aspectRatio) {
      resetCrop.aspect = aspectRatio;
    }
    setCrop(resetCrop);
    setCompletedCrop(null);
  };

  const toggleAspectRatio = () => {
    const newLockState = !lockAspectRatio;
    setLockAspectRatio(newLockState);
    
    // Update crop to include/remove aspect ratio and recalculate dimensions
    setCrop(prev => {
      if (newLockState && aspectRatio) {
        // Adding aspect ratio - recalculate crop to maintain 9:16
        const currentWidth = prev.width || 80;
        const currentHeight = prev.height || 80;
        const currentX = prev.x || 10;
        const currentY = prev.y || 10;
        
        // Calculate new dimensions based on aspect ratio
        // Use the smaller dimension to fit within current crop area
        let newWidth, newHeight;
        
        if (currentWidth / currentHeight > aspectRatio) {
          // Current crop is wider than target aspect - fit to height
          newHeight = currentHeight;
          newWidth = currentHeight * aspectRatio;
        } else {
          // Current crop is taller than target aspect - fit to width
          newWidth = currentWidth;
          newHeight = currentWidth / aspectRatio;
        }
        
        // Center the crop
        const newX = Math.max(0, currentX + (currentWidth - newWidth) / 2);
        const newY = Math.max(0, currentY + (currentHeight - newHeight) / 2);
        
        return {
          ...prev,
          width: newWidth,
          height: newHeight,
          x: newX,
          y: newY,
          aspect: aspectRatio,
        };
      } else {
        // Removing aspect ratio - allow free resizing
        const { aspect, ...rest } = prev;
        return rest;
      }
    });
  };

  return (
    <Modal
      show={open}
      onHide={handleCancel}
      centered
      size="lg"
      className="crop-modal"
    >
      <Modal.Header
        closeButton
        className="border-0 pb-0"
        style={{
          background: "linear-gradient(135deg, rgba(72,127,255,0.15) 0%, rgba(35,213,143,0.15) 100%)",
          padding: "20px 24px",
        }}
      >
        <div className="d-flex align-items-center gap-2">
          <Icon icon="mdi:crop" className="text-primary" style={{ fontSize: "24px" }} />
          <h5 className="mb-0 fw-bold">Crop Image</h5>
        </div>
      </Modal.Header>
      <Modal.Body style={{ padding: "24px" }}>
        <style>{`
          .ReactCrop__crop-selection {
            border: 2px solid #487FFF !important;
          }
          .ReactCrop__drag-handle {
            background-color: #487FFF !important;
            border: 2px solid #fff !important;
            width: 12px !important;
            height: 12px !important;
            box-shadow: 0 2px 4px rgba(0,0,0,0.3) !important;
          }
          .ReactCrop__drag-handle::after {
            content: '';
            position: absolute;
            width: 20px;
            height: 20px;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            cursor: inherit;
          }
          /* Make edge handles more visible and accessible */
          .ReactCrop__drag-handle--n,
          .ReactCrop__drag-handle--s {
            cursor: ns-resize !important;
            width: 100% !important;
            height: 8px !important;
            background-color: rgba(72, 127, 255, 0.3) !important;
            border: none !important;
          }
          .ReactCrop__drag-handle--e,
          .ReactCrop__drag-handle--w {
            cursor: ew-resize !important;
            width: 8px !important;
            height: 100% !important;
            background-color: rgba(72, 127, 255, 0.3) !important;
            border: none !important;
          }
          .ReactCrop__drag-handle--n::after,
          .ReactCrop__drag-handle--s::after,
          .ReactCrop__drag-handle--e::after,
          .ReactCrop__drag-handle--w::after {
            display: none;
          }
        `}</style>
        <div
          style={{
            position: "relative",
            width: "100%",
            minHeight: "400px",
            background: "#000",
            borderRadius: "8px",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          {imageSrc && (
            <ReactCrop
              key={`crop-${lockAspectRatio ? 'locked' : 'free'}`}
              crop={crop}
              onChange={onCropChange}
              onComplete={handleCropComplete}
              aspect={lockAspectRatio ? aspectRatio : undefined}
              minWidth={10}
              minHeight={10}
              keepSelection={true}
              style={{
                maxWidth: "100%",
                maxHeight: "70vh",
              }}
            >
              <img
                ref={imgRef}
                alt="Crop me"
                src={imageSrc}
                onLoad={onImageLoaded}
                style={{
                  maxWidth: "100%",
                  maxHeight: "70vh",
                  display: imageLoaded ? "block" : "none",
                }}
                crossOrigin="anonymous"
              />
            </ReactCrop>
          )}
          {!imageLoaded && imageSrc && (
            <div className="text-white text-center">
              <div className="spinner-border" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="mt-2">Loading image...</p>
            </div>
          )}
        </div>

        <div className="mt-3 d-flex align-items-center justify-content-between flex-wrap gap-2">
          <p className="text-muted mb-0" style={{ fontSize: "12px" }}>
            <Icon icon="mdi:information" className="me-1" />
            Drag to move • Drag corners/edges to resize from all sides
          </p>
          <div className="form-check form-switch">
            <input
              className="form-check-input"
              type="checkbox"
              id="lockAspect"
              checked={lockAspectRatio}
              onChange={toggleAspectRatio}
              style={{ cursor: "pointer" }}
            />
            <label className="form-check-label text-muted" htmlFor="lockAspect" style={{ fontSize: "12px", cursor: "pointer" }}>
              Lock Aspect Ratio (9:16)
            </label>
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer className="border-0 pt-0">
        <button
          type="button"
          onClick={handleCancel}
          className="btn btn-secondary rounded-3 px-4 py-2"
          disabled={cropping}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleCrop}
          className="btn btn-primary rounded-3 px-4 py-2 text-white"
          disabled={cropping || !completedCrop}
          style={{
            background: "linear-gradient(135deg, #487FFF, #23D58F)",
            border: "none",
            opacity: completedCrop ? 1 : 0.6,
          }}
        >
          {cropping ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
              Cropping...
            </>
          ) : (
            <>
              <Icon icon="mdi:check" className="me-2" />
              Apply Crop
            </>
          )}
        </button>
      </Modal.Footer>
    </Modal>
  );
};

export default ImageCropModal;
