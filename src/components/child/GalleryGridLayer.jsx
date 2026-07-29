"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@iconify/react/dist/iconify.js";
import Pagination from "../common/Pagination";
import toast from "react-hot-toast";
import useUserImageList from "@/hook/useUserImageList";
import ImageDetails from "../model/ImageDetails";
import moment from "moment";
import { useImageUrl } from "@/lib/imageUtils";
import axiosInstance from "@/axiosInstance/axiosInstance";
import Swal from "sweetalert2";

const GalleryGridLayer = ({ userId, returnTo }) => {
  const router = useRouter();
  const getImageUrl = useImageUrl();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [selectedImage, setSelectedImage] = useState(null);

  const { data, isLoading, error, mutate } = useUserImageList(
    userId,
    currentPage,
    pageSize
  );

  const userImageList = data?.User_data || [];
  const totalCount = data?.state?.total || 0;

  useEffect(() => {
    if (error) {
      toast.error("Failed to fetch user images");
    }
  }, [error]);

  const handleImageClick = (imageData) => {
    setSelectedImage(imageData);
  };

  const handleCloseModal = () => {
    setSelectedImage(null);
  };

  const handleDeleteImage = (imageData, e) => {
    e.stopPropagation(); // Prevent opening the image details modal
    
    let isSoftDelete = true;
    const sourceLabel =
      imageData.mediaSourceLabel ||
      imageData.categoryName ||
      imageData.filterName ||
      "Custom face swap";

    Swal.fire({
      icon: "warning",
      title: "Delete Generated Media",
      html: `
        <div class="text-start">
          <p class="mb-3"><strong>Are you sure you want to delete this generated media?</strong></p>
          <div class="mb-3" style="max-height: 200px; overflow-y: auto; border: 1px solid #e9ecef; padding: 10px; border-radius: 8px;">
            <div style="width: 100%; aspect-ratio: 2/3; overflow: hidden; border-radius: 8px;">
              <img src="${getImageUrl(imageData.generatedImage)}" alt="${sourceLabel}" style="width: 100%; height: 100%; object-fit: cover;">
            </div>
            <p class="mt-2 mb-0"><strong>Category / source:</strong> ${sourceLabel}</p>
            <p class="mb-0"><strong>Date:</strong> ${moment(imageData.createdAt).format("DD MMM YYYY")}</p>
          </div>
          <div class="form-check mb-2">
            <input class="form-check-input" type="checkbox" id="permanentDeleteGenMedia" style="cursor: pointer;">
            <label class="form-check-label" for="permanentDeleteGenMedia" style="cursor: pointer;">
              <strong>Permanent Delete</strong>
            </label>
          </div>
          <p id="deleteHelperGenMedia" class="text-success mb-0" style="font-size: 13px;">
            ✓ Soft delete - can be restored later
          </p>
        </div>
      `,
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
      showCancelButton: true,
      confirmButtonColor: "#f1416c",
      cancelButtonColor: "#6c757d",
      showLoaderOnConfirm: true,
      didOpen: () => {
        const checkbox = document.getElementById("permanentDeleteGenMedia");
        const helper = document.getElementById("deleteHelperGenMedia");

        if (checkbox && helper) {
          checkbox.addEventListener("change", (e) => {
            isSoftDelete = !e.target.checked;
            if (e.target.checked) {
              helper.textContent = "⚠️ This will permanently delete from database";
              helper.className = "text-danger";
            } else {
              helper.textContent = "✓ Soft delete - can be restored later";
              helper.className = "text-success";
            }
          });
        }
      },
      preConfirm: () => {
        return { isSoftDelete };
      },
      allowOutsideClick: () => !Swal.isLoading(),
    }).then(async (result) => {
      if (result.isConfirmed && result.value) {
        try {
          await axiosInstance.delete(`admin/deleteGenMedia/${imageData._id}`, {
            data: {
              isSoftDelete: result.value.isSoftDelete,
            },
          });

          toast.success(
            `Generated media ${result.value.isSoftDelete ? "soft deleted" : "permanently deleted"} successfully`
          );
          
          mutate(); // Refresh the data
        } catch (error) {
          toast.error(error?.response?.data?.message || "Delete failed");
        }
      }
    });
  };

  return (
    <>
      <div className="card h-100 p-0 radius-12">
        <div className="card-header border-bottom bg-base py-16 px-24 d-flex align-items-center justify-content-between">
          <h6 className="text-lg mb-0">User Gallery</h6>
          <button
            onClick={() => router.push(returnTo)}
            className="btn btn-secondary text-sm btn-sm px-12 py-12 radius-8 d-flex align-items-center gap-2"
          >
            <Icon icon="mdi:arrow-left" className="icon text-xl" />
            Back to Users List
          </button>
        </div>
        <div className="card-body p-24 pt-10">
          <div className="row gy-4">
            {isLoading ? (
              <p className="text-center">Loading...</p>
            ) : userImageList.length === 0 ? (
              <p className="text-center">No images found for this user.</p>
            ) : (
              userImageList.map((imageData) => {
                const sourceLabel =
                  imageData.mediaSourceLabel ||
                  imageData.categoryName ||
                  imageData.filterName ||
                  "Custom face swap";
                return (
                <div
                  key={imageData._id}
                  className="col-xxl-3 col-sm-6"
                >
                  <div className="card h-100 radius-12 p-0 overflow-hidden position-relative">
                    <div
                      style={{ aspectRatio: "2 / 3", overflow: "hidden", cursor: "pointer" }}
                      className="card-body p-0 gradient-overlay bottom-0 start-0"
                      onClick={() => handleImageClick(imageData)}
                    >
                      <img
                        src={getImageUrl(imageData.generatedImage)}
                        alt=""
                        className="w-100 h-100 object-fit-cover"
                      />
                      <div className="position-absolute start-0 top-0 p-10 z-2">
                        <button
                          onClick={(e) => handleDeleteImage(imageData, e)}
                          className="w-32-px h-32-px bg-danger-focus text-danger-main rounded-circle d-inline-flex align-items-center justify-content-center border-0"
                          style={{
                            boxShadow: "0 2px 8px rgba(241,65,108,0.4)",
                            cursor: "pointer",
                            transition: "all 0.2s ease",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = "scale(1.1)";
                            e.currentTarget.style.boxShadow = "0 4px 12px rgba(241,65,108,0.6)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = "scale(1)";
                            e.currentTarget.style.boxShadow = "0 2px 8px rgba(241,65,108,0.4)";
                          }}
                        >
                          <Icon icon="mingcute:delete-2-line" style={{ fontSize: "18px" }} />
                        </button>
                      </div>
                      <div className="position-absolute w-100 start-0 bottom-0 p-24 z-1">
                        <div className="d-flex align-items-center justify-content-between">
                          <h5 className="card-title text-white text-lg mb-6 text-truncate me-2">
                            {sourceLabel}
                          </h5>
                          <p className="text-white text-lg mb-6">
                            {moment(imageData.createdAt).format("DD MMM YYYY")}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
              })
            )}
          </div>

          <div className="d-flex align-items-center justify-content-end flex-wrap gap-2 mt-24">
            {/* PageSize Selector */}
            <div className="d-flex align-items-center gap-2">
              <label htmlFor="pageSize">Show</label>
              <select
                id="pageSize"
                className="form-select"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1); // reset to page 1 when pageSize changes
                }}
              >
                <option value={8}>8</option>
                <option value={12}>12</option>
                <option value={24}>24</option>
                <option value={48}>48</option>
              </select>
            </div>

            <Pagination
              currentPage={currentPage}
              totalCount={totalCount}
              pageSize={pageSize}
              onPageChange={(page) => setCurrentPage(page)}
            />
          </div>
        </div>
      </div>

      {/* Modal for showing images */}
      <ImageDetails
        selectedImage={selectedImage}
        handleCloseModal={handleCloseModal}
      />
    </>
  );
};

export default GalleryGridLayer;
