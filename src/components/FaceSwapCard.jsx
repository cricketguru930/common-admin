"use client";
import React from "react";
import { useImageUrl } from "@/lib/imageUtils";

const FaceSwapCard = ({ data }) => {
  const { userImage, referenceImage, generatedImage, createdAt } = data;
  const getImageUrl = useImageUrl();

  const formattedDate = new Date(createdAt).toLocaleString();

  return (
    <div className="card h-100 p-0 radius-12 overflow-hidden gallery-scale mb-4">
      <div className="card-body p-24">
        <div className="row gy-4">
          <div className="col-xxl-4 col-md-4 col-sm-6">
            <div className="hover-scale-img border radius-16 overflow-hidden p-8">
              <p className="text-center mb-1">User Image</p>
              <div
                style={{ height: "260px" }}
                className="popup-img w-100 d-flex radius-12 overflow-hidden"
              >
                <img
                  src={getImageUrl(userImage)}
                  alt=""
                  className="hover-scale-img__img w-100 h-100 object-fit-contain"
                />
              </div>
            </div>
          </div>
          <div className="col-xxl-4 col-md-4 col-sm-6">
            <div className="hover-scale-img border radius-16 overflow-hidden p-8">
              <p className="text-center mb-1">Reference Image</p>
              <div
                style={{ height: "260px" }}
                className="popup-img w-100 d-flex radius-12 overflow-hidden"
              >
                <img
                  src={getImageUrl(referenceImage)}
                  alt=""
                  className="hover-scale-img__img w-100 h-100 object-fit-contain"
                />
              </div>
            </div>
          </div>
          <div className="col-xxl-4 col-md-4 col-sm-6">
            <div className="hover-scale-img border radius-16 overflow-hidden p-8">
              <p className="text-center mb-1">Generated Image</p>
              <div
                style={{ height: "260px" }}
                className="popup-img w-100 d-flex radius-12 overflow-hidden"
              >
                <img
                  src={getImageUrl(generatedImage)}
                  alt=""
                  className="hover-scale-img__img w-100 h-100 object-fit-contain"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 text-center">
          <p className="text-muted">Created At: {formattedDate}</p>
        </div>
      </div>
    </div>
  );
};

export default FaceSwapCard;
