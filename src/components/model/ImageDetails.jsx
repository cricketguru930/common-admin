"use client";
import React from "react";
import { Modal } from "react-bootstrap";
import { useImageUrl } from "@/lib/imageUtils";
import { Icon } from "@iconify/react";
import moment from "moment";
import { handleBrokenImage } from "@/helper/handleBrokenImage";

const ImageDetails = ({ selectedImage, handleCloseModal }) => {
  const getImageUrl = useImageUrl();
  
  const imageTypes = selectedImage ? [
    { label: "User Image", src: selectedImage.userImage, icon: "mdi:account" },
    { label: "Reference Image", src: selectedImage.referenceImage, icon: "mdi:image-multiple" },
    { label: "Generated Image", src: selectedImage.generatedImage, icon: "mdi:auto-fix" },
  ] : [];
  
  return (
    <>
      <Modal
        show={!!selectedImage}
        onHide={handleCloseModal}
        size="xl"
        centered
        className="image-details-modal-modern"
        style={{ zIndex: 1055 }}
      >
        <Modal.Header 
          closeButton 
          className="border-0"
          style={{
            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(108, 92, 231, 0.1) 100%)",
            padding: "24px 28px",
            borderRadius: "12px 12px 0 0",
          }}
        >
          <Modal.Title 
            style={{
              fontSize: "22px",
              fontWeight: "600",
              color: "#2d3748",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <Icon icon="mdi:image-multiple-outline" style={{ fontSize: "28px", color: "#487FFF" }} />
            Image Details
          </Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ padding: "28px" }}>
          {selectedImage && (
            <>
              {/* Image Display Section */}
              <div className="row g-4 mb-4">
                {imageTypes.map(({ label, src, icon }, index) => (
                  <div key={index} className="col-md-4">
                    <div className="text-center mb-3">
                      <Icon 
                        icon={icon} 
                        style={{ 
                          fontSize: "20px", 
                          color: "#487FFF",
                          marginRight: "8px"
                        }} 
                      />
                      <h6 
                        className="mb-0 fw-semibold"
                        style={{ 
                          color: "#2d3748",
                          fontSize: "15px"
                        }}
                      >
                        {label}
                      </h6>
                    </div>
                    <div
                      style={{
                        width: "100%",
                        minHeight: "400px",
                        maxHeight: "500px",
                        overflow: "hidden",
                        borderRadius: "12px",
                        backgroundColor: "#f8f9fa",
                        border: "2px solid #e9ecef",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "12px",
                        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                        transition: "all 0.3s ease",
                        cursor: "pointer",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = "#487FFF";
                        e.currentTarget.style.boxShadow = "0 6px 20px rgba(72, 127, 255, 0.15)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = "#e9ecef";
                        e.currentTarget.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.08)";
                      }}
                    >
                      <img
                        src={getImageUrl(src)}
                        alt={label}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "contain",
                          maxHeight: "100%",
                          display: "block",
                        }}
                        onError={handleBrokenImage}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Metadata Section */}
              <div 
                style={{
                  background: "linear-gradient(135deg, rgba(72, 127, 255, 0.05) 0%, rgba(108, 92, 231, 0.05) 100%)",
                  borderRadius: "12px",
                  padding: "20px",
                  border: "1px solid rgba(72, 127, 255, 0.1)",
                }}
              >
                <div className="row g-3">
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <Icon 
                        icon="mdi:identifier" 
                        style={{ fontSize: "18px", color: "#487FFF" }} 
                      />
                      <strong style={{ color: "#495057", fontSize: "14px" }}>Task ID:</strong>
                    </div>
                    <p 
                      className="mb-0"
                      style={{ 
                        color: "#6c757d",
                        fontSize: "15px",
                        fontWeight: "500",
                        marginLeft: "26px"
                      }}
                    >
                      {selectedImage.taskId || "N/A"}
                    </p>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <Icon 
                        icon="mdi:calendar-clock" 
                        style={{ fontSize: "18px", color: "#487FFF" }} 
                      />
                      <strong style={{ color: "#495057", fontSize: "14px" }}>Created At:</strong>
                    </div>
                    <p 
                      className="mb-0"
                      style={{ 
                        color: "#6c757d",
                        fontSize: "15px",
                        fontWeight: "500",
                        marginLeft: "26px"
                      }}
                    >
                      {moment(selectedImage.createdAt).format("DD MMM YYYY HH:mm")}
                    </p>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <Icon 
                        icon="mdi:check-circle" 
                        style={{ fontSize: "18px", color: "#487FFF" }} 
                      />
                      <strong style={{ color: "#495057", fontSize: "14px" }}>Status:</strong>
                    </div>
                    <div style={{ marginLeft: "26px" }}>
                      <span 
                        className="badge px-3 py-2"
                        style={{
                          background: selectedImage.status === "completed" 
                            ? "linear-gradient(135deg, #10b981 0%, #059669 100%)"
                            : selectedImage.status === "processing"
                            ? "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
                            : "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                          color: "#fff",
                          fontSize: "13px",
                          fontWeight: "600",
                          borderRadius: "8px",
                          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
                        }}
                      >
                        {selectedImage.status || "N/A"}
                      </span>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <Icon 
                        icon="mdi:star-circle" 
                        style={{ fontSize: "18px", color: "#487FFF" }} 
                      />
                      <strong style={{ color: "#495057", fontSize: "14px" }}>Credit Points:</strong>
                    </div>
                    <p 
                      className="mb-0"
                      style={{ 
                        color: "#6c757d",
                        fontSize: "15px",
                        fontWeight: "500",
                        marginLeft: "26px"
                      }}
                    >
                      {selectedImage.usedCreditPoints || 0}
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer 
          className="border-0"
          style={{
            background: "#f8f9fa",
            padding: "16px 28px",
            borderRadius: "0 0 12px 12px",
          }}
        >
          <button
            onClick={handleCloseModal}
            className="btn btn-primary px-4 py-2"
            style={{
              background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
              border: "none",
              borderRadius: "8px",
              fontWeight: "600",
              boxShadow: "0 4px 12px rgba(72, 127, 255, 0.3)",
              transition: "all 0.3s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 6px 16px rgba(72, 127, 255, 0.4)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 4px 12px rgba(72, 127, 255, 0.3)";
            }}
          >
            Close
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default ImageDetails;
