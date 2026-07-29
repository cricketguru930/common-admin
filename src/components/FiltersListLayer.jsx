"use client";

import { useSearchParams, useRouter, usePathname } from "next/navigation";
import React, { useEffect, useState, useMemo, useCallback } from "react";
import { Icon } from "@iconify/react";
import { Modal } from "react-bootstrap";
import Pagination from "./common/Pagination";
import axiosInstance from "@/axiosInstance/axiosInstance";
import AddEditFilterModel from "./model/AddEditFilterModel";
import AddEditCategoryModel from "./model/AddEditCategoryModel";
import BulkUploadFilter from "./model/BulkUploadFilter";
import DeleteFilterModal from "./model/DeleteFilterModal";
import Swal from "sweetalert2";
import toast from "react-hot-toast";
import useFilterList from "@/hook/useFilterList";
import { useImageUrl } from "@/lib/imageUtils";
import {
  resolveFilterVideoSrc,
  resolveFilterPosterSrc,
  escapeHtmlAttr,
  playVideoOnHover,
  pauseVideoOnHoverLeave,
} from "@/lib/filterMediaUtils";
import { useApp } from "@/context/AppContext";
import useSWR from "swr";
import { getBadges } from "@/services/badgeApi";
import { convertPendingFilterM3u8ToMp4 } from "@/services/filterConvertApi";

const filterBelongsToApp = (filter, packageName) =>
  packageName && (filter?.packageName || "").trim() === (packageName || "").trim();

/** @param {string | null} raw */
const parsePageSizeParam = (raw) => {
  if (raw === "all" || raw === "0") return "all";
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : 24;
};

const M3U8_UNLOCK_CLICKS = 5;

const ScrollToTopButton = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const toggleVisibility = () => {
      if (window.pageYOffset > 300) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener("scroll", toggleVisibility);

    return () => {
      window.removeEventListener("scroll", toggleVisibility);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  return (
    <>
      {isVisible && (
        <button
          onClick={scrollToTop}
          className="btn btn-primary rounded-circle d-flex align-items-center justify-content-center"
          style={{
            position: "fixed",
            bottom: "30px",
            right: "30px",
            width: "50px",
            height: "50px",
            zIndex: 1000,
            boxShadow: "0 4px 12px rgba(72, 127, 255, 0.4)",
            transition: "all 0.3s ease",
            background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
            border: "none",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "translateY(-5px)";
            e.currentTarget.style.boxShadow = "0 6px 20px rgba(72, 127, 255, 0.5)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = "0 4px 12px rgba(72, 127, 255, 0.4)";
          }}
          title="Scroll to top"
        >
          <Icon icon="mdi:arrow-up" className="text-white" style={{ fontSize: "24px" }} />
        </button>
      )}
    </>
  );
};
const FiltersListLayer = ({ category_id }) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const category_name = searchParams.get("name");
  const pageCategoryTypeRaw = searchParams.get("ctype");
  const pageCategoryType =
    pageCategoryTypeRaw === "video" || pageCategoryTypeRaw === "image" ? pageCategoryTypeRaw : null;
  const getImageUrl = useImageUrl();
  const { selectedApp, appsLoading } = useApp();
  const packageName = selectedApp?.packageName;

  // Fetch filters for selected app
  const { data, isLoading, error, mutate } = useFilterList(category_id);
  const allFilters = data?.filter_data || [];
  const { data: badges = [] } = useSWR("badges", getBadges, { revalidateOnFocus: false });

  // Frontend state for pagination and filtering
  const [currentPage, setCurrentPage] = useState(
    parseInt(searchParams.get("page")) || 1
  );
  // Default 24 = 6 filters per row × 4 rows (see grid col-lg-2); "all" = no pagination
  const [pageSize, setPageSize] = useState(() =>
    parsePageSizeParam(searchParams.get("pageSize"))
  );
  const [isEnableFilter, setIsEnableFilter] = useState(
    searchParams.get("status") === "enable" ? true : 
    searchParams.get("status") === "disable" ? false : 
    null
  );

  // Modal states
  const [open, setOpen] = useState(false);
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false);
  const [categoryEditOpen, setCategoryEditOpen] = useState(false);
  const [categoryData, setCategoryData] = useState({});
  const [rowData, setRowData] = useState({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [multiDeleteMode, setMultiDeleteMode] = useState(false);
  const [selectedFilters, setSelectedFilters] = useState(new Set());
  const [multiDeleteModalOpen, setMultiDeleteModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [filterToDelete, setFilterToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  /** Full-screen preview: image URL or video URL */
  const [mediaPreview, setMediaPreview] = useState(null);
  const [setAddRequiredLoading, setSetAddRequiredLoading] = useState(false);
  /** m3u8 → mp4 for this category only — same 5-click unlock as category list (prevents accidents). */
  const [m3u8Unlocked, setM3u8Unlocked] = useState(false);
  const [m3u8UnlockClicks, setM3u8UnlockClicks] = useState(0);
  const [isConvertingM3u8, setIsConvertingM3u8] = useState(false);
  /** When URL has no `ctype`, load category.type from API (image vs video). */
  const [fetchedCategoryKind, setFetchedCategoryKind] = useState(null);

  const categoryKindForM3u8 = pageCategoryType ?? fetchedCategoryKind;
  const isVideoCategory = categoryKindForM3u8 === "video";

  const filteredFilters = useMemo(() => {
    if (!packageName) return [];
    let result = allFilters.filter((f) => filterBelongsToApp(f, packageName));
    if (isEnableFilter !== null) {
      result = result.filter((f) => f.isEnable === isEnableFilter);
    }
    result.sort((a, b) => {
      const oa = a.order ?? 999;
      const ob = b.order ?? 999;
      return oa - ob;
    });
    return result;
  }, [allFilters, packageName, isEnableFilter]);

  // Paginate the filtered results
  const paginatedFilters = useMemo(() => {
    if (pageSize === "all") return filteredFilters;
    const startIndex = (currentPage - 1) * pageSize;
    return filteredFilters.slice(startIndex, startIndex + pageSize);
  }, [filteredFilters, currentPage, pageSize]);

  const totalCount = filteredFilters.length;
  const totalPages =
    pageSize === "all" ? 1 : Math.ceil(totalCount / pageSize) || 1;

  const listRangeStart =
    totalCount === 0
      ? 0
      : pageSize === "all"
        ? 1
        : (currentPage - 1) * pageSize + 1;
  const listRangeEnd =
    pageSize === "all"
      ? totalCount
      : Math.min(currentPage * pageSize, totalCount);

  // Use filtered filters for multi-delete modal
  const allFiltersForDelete = filteredFilters;

  useEffect(() => {
    if (error) toast.error("Failed to fetch filter list");
  }, [error]);

  // Reset to page 1 when filters change or total pages decrease
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(1);
    }
  }, [totalPages, currentPage]);

  useEffect(() => {
    if (pageSize === "all" && currentPage !== 1) setCurrentPage(1);
  }, [pageSize, currentPage]);

  useEffect(() => {
    if (category_id === "all" || !packageName) {
      setFetchedCategoryKind(null);
      return;
    }
    if (pageCategoryType === "image" || pageCategoryType === "video") {
      setFetchedCategoryKind(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const response = await axiosInstance.post("admin/category/get", {
          page: 1,
          limit: 500,
          packageName,
        });
        const categories = response?.data?.data?.category_data || [];
        const cat = categories.find((c) => String(c._id) === String(category_id));
        const t =
          String(cat?.type ?? "image").toLowerCase().trim() === "video"
            ? "video"
            : "image";
        if (!cancelled) setFetchedCategoryKind(t);
      } catch {
        if (!cancelled) setFetchedCategoryKind("image");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [category_id, packageName, pageCategoryType]);

  useEffect(() => {
    if (!isVideoCategory) {
      setM3u8Unlocked(false);
      setM3u8UnlockClicks(0);
    }
  }, [isVideoCategory]);

  // Update URL params when state changes (but preserve returnTo)
  useEffect(() => {
    const params = new URLSearchParams();
    if (category_name) params.set("name", category_name);
    if (currentPage > 1) params.set("page", currentPage.toString());
    if (pageSize === "all") params.set("pageSize", "all");
    else if (pageSize !== 24) params.set("pageSize", String(pageSize));
    if (isEnableFilter !== null) {
      params.set("status", isEnableFilter ? "enable" : "disable");
    }
    // IMPORTANT: Preserve returnTo parameter if it exists
    const returnTo = searchParams.get("returnTo");
    if (returnTo) {
      params.set("returnTo", returnTo);
    }
    const ctype = searchParams.get("ctype");
    if (ctype === "image" || ctype === "video") {
      params.set("ctype", ctype);
    }

    const queryString = params.toString();
    const currentQuery = searchParams.toString();

    // Only update URL if it's different to avoid infinite loops
    if (queryString !== currentQuery) {
      const newUrl = queryString
        ? `/category-list/${category_id}?${queryString}`
        : `/category-list/${category_id}${category_name ? `?name=${encodeURIComponent(category_name)}` : ""}`;
      router.replace(newUrl, { scroll: false });
    }
  }, [currentPage, pageSize, isEnableFilter, category_id, category_name, router, searchParams]);

  const handleBack = () => {
    // Get returnTo params from URL or use default
    const returnTo = searchParams.get("returnTo");

    if (returnTo) {
      // Decode the returnTo URL
      try {
        const decodedReturnTo = decodeURIComponent(returnTo);
        router.push(decodedReturnTo);
      } catch (e) {
        // If decoding fails, use as is
        router.push(returnTo);
      }
    } else {
      router.push("/category-list");
    }
  };

  // Handle "All Filters" case - show appropriate title
  const displayTitle = category_id === "all" ? "All Filters" : category_name;

  const handleClearFilters = () => {
    setIsEnableFilter(null);
    setCurrentPage(1);
  };

  const hasActiveFilters = isEnableFilter !== null;

  const handleEdit = (record) => {
    setRowData(record);
    setOpen(true);
  };

  const handleSetAllAddRequired = async () => {
    if (category_id === "all") {
      toast.error("Open a single category to use this action");
      return;
    }
    if (!packageName) {
      toast.error("Select an app first");
      return;
    }
    const result = await Swal.fire({
      icon: "question",
      title: "Add required for all filters?",
      html: `<p class="mb-2">Category: <strong>${category_name || "this category"}</strong> · current app</p>
        <p class="mb-0 small text-muted text-start"><strong>Apply Lock</strong> → <code>addRequired: true</code> on every filter.<br/>
        <strong>Remove Lock</strong> → <code>addRequired: false</code> on every filter.</p>`,
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: "Apply Lock",
      denyButtonText: "Remove Lock",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#487fff",
      denyButtonColor: "#6c757d",
      reverseButtons: true,
    });
    if (result.isDismissed) return;
    const addRequired = result.isConfirmed ? true : result.isDenied ? false : null;
    if (addRequired === null) return;

    setSetAddRequiredLoading(true);
    try {
      const res = await axiosInstance.post("admin/filter/setAllAddRequired", {
        categoryId: category_id,
        packageName,
        addRequired,
      });
      const d = res?.data?.data;
      const n = typeof d?.modifiedCount === "number" ? d.modifiedCount : d?.matchedCount;
      const lockWord = addRequired ? "ON (lock)" : "OFF (unlock)";
      toast.success(
        typeof n === "number"
          ? `addRequired ${lockWord} for ${n} filter(s)`
          : res?.data?.message || "Done"
      );
      mutate();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update filters");
    } finally {
      setSetAddRequiredLoading(false);
    }
  };

  const handleConvertFilterM3u8ThisCategory = async () => {
    if (category_id === "all" || !isVideoCategory) return;
    if (isConvertingM3u8) return;

    if (!m3u8Unlocked) {
      const next = m3u8UnlockClicks + 1;
      if (next >= M3U8_UNLOCK_CLICKS) {
        setM3u8Unlocked(true);
        setM3u8UnlockClicks(0);
      } else {
        setM3u8UnlockClicks(next);
      }
      return;
    }

    setIsConvertingM3u8(true);
    setMenuOpen(false);
    const toastId = toast.loading("Converting m3u8 → mp4 for this category…");
    try {
      const resp = await convertPendingFilterM3u8ToMp4(category_id);
      const data = resp?.data || {};
      const total = data.total ?? 0;
      if (total === 0) {
        toast.success("No video filters pending m3u8 → mp4 in this category.", { id: toastId });
      } else {
        const succeeded = data.succeeded ?? 0;
        const failed = data.failed ?? 0;
        const skipped = data.skipped ?? 0;
        toast.success(
          `This category: processed ${total} filter(s): ${succeeded} saved, ${failed} failed, ${skipped} skipped.`,
          { id: toastId, duration: 6000 }
        );
      }
      mutate();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to convert m3u8 filters.";
      toast.error(msg, { id: toastId });
    } finally {
      setIsConvertingM3u8(false);
    }
  };

  const handleEditCategory = async () => {
    if (category_id === "all") {
      toast.error("Cannot edit 'All Filters' category");
      return;
    }
    
    try {
      // Fetch category data
      const response = await axiosInstance.post("admin/category/get", {
        page: 1,
        limit: 500,
        ...(packageName && { packageName }),
      });
      const categories = response?.data?.data?.category_data || [];
      const category = categories.find((cat) => cat._id === category_id);
      
      if (category) {
        setCategoryData(category);
        setCategoryEditOpen(true);
      } else {
        toast.error("Category not found");
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to load category");
    }
  };

  const handleCategoryUpdate = (page, limit, search) => {
    // Refresh filter list after category update
    mutate();
    // Optionally refresh the page or update category name in URL
    // The category name might have changed, so we could refetch category data
    // Note: page, limit, search params are ignored here as FiltersListLayer doesn't use pagination params
  };

  const handleToggleFilterStatus = (filter) => {
    const nextVisible = !(filter?.isEnable ?? true);
    Swal.fire({
      icon: "question",
      title: `Are you sure you want to ${nextVisible ? "show" : "hide"} ${
        filter?.name || "this filter"
      }?`,
      confirmButtonText: `Yes, ${nextVisible ? "show" : "hide"} it`,
      cancelButtonText: "No, cancel",
      showCancelButton: true,
      confirmButtonColor: nextVisible ? "#50cd89" : "#f1416c",
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          await axiosInstance.put(`admin/filter/update/${filter?._id}`, {
            isEnable: nextVisible,
          });
          toast.success(`Filter ${nextVisible ? "visible" : "hidden"} successfully`);
          mutate();
        } catch (error) {
          toast.error(
            error?.response?.data?.message || `Failed to update filter`
          );
        }
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });
  };

  const handleDeleteFilter = (row) => {
    // Prepare filter data with full image URL for display
    const filterData = {
      ...row,
      image: row?.image ? getImageUrl(row.image) : null,
      originalImage: row?.image, // Keep original image path for API
    };
    setFilterToDelete(filterData);
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async (isSoftDelete) => {
    if (!filterToDelete) return;

    setDeleting(true);
    try {
      // Use the same API as multiple delete with same payload format
      const ids = [filterToDelete._id];
      // Use original image path (not full URL) for API
      const images = filterToDelete.originalImage ? [filterToDelete.originalImage] : [];

      await axiosInstance.delete("admin/filter/delete", {
        data: {
          isSoftDelete: isSoftDelete,
          ids: ids,
          images: images,
        },
      });

      toast.success(
        isSoftDelete
          ? "Filter soft deleted successfully"
          : "Filter permanently deleted successfully"
      );
      
      setDeleteModalOpen(false);
      setFilterToDelete(null);
      mutate();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  // Multiple Delete Functions
  const toggleMultiDeleteMode = () => {
    setMultiDeleteModalOpen(true);
    setSelectedFilters(new Set());
  };

  const handleCloseMultiDeleteModal = () => {
    setMultiDeleteModalOpen(false);
    setSelectedFilters(new Set());
  };

  const toggleFilterSelection = (filterId) => {
    setSelectedFilters((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(filterId)) {
        newSet.delete(filterId);
      } else {
        newSet.add(filterId);
      }
      return newSet;
    });
  };

  const handleSelectAll = (checked) => {
    if (checked) {
      // Select all filters from the allFiltersForDelete array
      setSelectedFilters(new Set(allFiltersForDelete.map((f) => f._id)));
    } else {
      setSelectedFilters(new Set());
    }
  };

  const openMediaPreview = useCallback((url, isVideo = false) => {
    if (process.env.NODE_ENV === "development") {
      console.log("[FilterVideoTile] openMediaPreview", {
        isVideo: !!isVideo,
        hasUrl: !!url,
        urlPreview: typeof url === "string" ? url.slice(0, 160) : url,
      });
    }
    if (!url) {
      if (process.env.NODE_ENV === "development") {
        console.warn("[FilterVideoTile] openMediaPreview skipped: empty url");
      }
      return;
    }
    setMediaPreview({ url, isVideo: !!isVideo });
  }, []);

  const renderFilterThumbnail = useCallback(
    (filter) => {
      const posterSrc = resolveFilterPosterSrc(filter, getImageUrl);
      const videoSrcRaw = resolveFilterVideoSrc(filter, getImageUrl, {
        withSeekHint: !posterSrc,
      });
      const imgSrc = filter?.image ? getImageUrl(filter.image) : "";

      if (videoSrcRaw) {
        const previewForModal = resolveFilterVideoSrc(filter, getImageUrl, {
          withSeekHint: false,
        });
        return (
          <video
            src={videoSrcRaw}
            poster={posterSrc || undefined}
            muted
            loop
            playsInline
            preload={posterSrc ? "none" : "metadata"}
            className="w-100 h-100 object-fit-cover"
            role="button"
            tabIndex={0}
            onMouseEnter={playVideoOnHover}
            onMouseLeave={pauseVideoOnHoverLeave}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (process.env.NODE_ENV === "development") {
                console.log("[FilterVideoTile] tile click", {
                  filterId: filter?._id,
                  modalUrl: typeof previewForModal === "string" ? previewForModal.slice(0, 160) : previewForModal,
                });
              }
              openMediaPreview(previewForModal, true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openMediaPreview(previewForModal, true);
              }
            }}
            style={{ cursor: "pointer" }}
          />
        );
      }

      if (imgSrc) {
        return (
          <img
            src={imgSrc}
            alt={filter.name || ""}
            className="w-100 h-100 object-fit-cover"
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openMediaPreview(imgSrc, false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openMediaPreview(imgSrc, false);
              }
            }}
            style={{ cursor: "pointer" }}
          />
        );
      }

      return (
        <div className="w-100 h-100 d-flex align-items-center justify-content-center bg-dark bg-opacity-25">
          <Icon icon="mdi:movie-open-off-outline" className="text-white text-opacity-75" style={{ fontSize: "40px" }} />
        </div>
      );
    },
    [getImageUrl, openMediaPreview]
  );

  const handleDeleteMultipleFilters = async () => {
    if (selectedFilters.size === 0) {
      toast.error("Please select at least one filter");
      return;
    }

    const selectedFilterData = allFiltersForDelete.filter((f) => selectedFilters.has(f._id));
    let isSoftDelete = true; // Default to soft delete

    // Create image preview HTML (limit to 9 visible)
    const visibleFilters = selectedFilterData.slice(0, 9);
    const remainingCount = selectedFilterData.length - 9;
    const imagePreviews = visibleFilters
      .map((filter) => {
        const posterSrc = resolveFilterPosterSrc(filter, getImageUrl);
        const videoSrc = resolveFilterVideoSrc(filter, getImageUrl, {
          withSeekHint: !posterSrc,
        });
        const imgPath = filter?.image ? getImageUrl(filter.image) : "";
        const inner = videoSrc
          ? posterSrc
            ? `<img src="${escapeHtmlAttr(posterSrc)}" alt="${escapeHtmlAttr(
                filter.name || ""
              )}" style="width: 100%; height: 100%; object-fit: cover;">`
            : `<video src="${escapeHtmlAttr(videoSrc)}" muted playsinline preload="metadata" style="width: 100%; height: 100%; object-fit: cover;"></video>`
          : imgPath
            ? `<img src="${escapeHtmlAttr(imgPath)}" alt="${escapeHtmlAttr(
                filter.name || ""
              )}" style="width: 100%; height: 100%; object-fit: cover;">`
            : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#343a40;color:#adb5bd;font-size:22px;">▶</div>`;
        return `
        <div style="width: 80px; height: 80px; margin: 5px; border-radius: 8px; overflow: hidden; display: inline-block;">
          ${inner}
        </div>
      `;
      })
      .join("");

    const { value: formValues } = await Swal.fire({
      icon: "warning",
      title: "Delete Filters",
      html: `
        <div class="text-start">
          <p class="mb-3"><strong>Are you sure you want to delete ${
            selectedFilters.size
          } filter(s)?</strong></p>
          ${
            selectedFilterData.length > 0
              ? `
            <div class="mb-3" style="max-height: 200px; overflow-y: auto; border: 1px solid #e9ecef; padding: 10px; border-radius: 8px;">
              ${imagePreviews}
              ${
                remainingCount > 0
                  ? `<p class="text-center mt-2 mb-0"><strong>+${remainingCount} more</strong></p>`
                  : ""
              }
            </div>
          `
              : ""
          }
          <div class="form-check mb-2">
            <input class="form-check-input" type="checkbox" id="permanentDeleteMultiple" style="cursor: pointer;">
            <label class="form-check-label" for="permanentDeleteMultiple" style="cursor: pointer;">
              Permanently delete (cannot be recovered)
            </label>
          </div>
          <small id="deleteHelperMultiple" class="text-success">
            ✓ Soft delete - can be restored later
          </small>
        </div>
      `,
      confirmButtonText: `Delete ${selectedFilters.size} Filter(s)`,
      confirmButtonColor: "#f1416c",
      showCancelButton: true,
      cancelButtonText: "Cancel",
      focusConfirm: false,
      didOpen: () => {
        const checkbox = document.getElementById("permanentDeleteMultiple");
        const helper = document.getElementById("deleteHelperMultiple");

        checkbox.addEventListener("change", (e) => {
          isSoftDelete = !e.target.checked;
          if (e.target.checked) {
            helper.textContent = "⚠️ This will permanently delete from database and Cloudinary";
            helper.className = "text-danger";
          } else {
            helper.textContent = "✓ Soft delete - can be restored later";
            helper.className = "text-success";
          }
        });
      },
      preConfirm: () => {
        return { isSoftDelete };
      },
    });

    if (formValues) {
      try {
        const ids = Array.from(selectedFilters);
        const images = selectedFilterData.map((f) => f.image).filter(Boolean);

        await axiosInstance.delete("admin/filter/delete", {
          data: {
            isSoftDelete: formValues.isSoftDelete,
            ids,
            images,
          },
        });

        toast.success(
          `${selectedFilters.size} filter(s) ${
            formValues.isSoftDelete ? "soft deleted" : "permanently deleted"
          } successfully`
        );

        // Close modal and clear selections
        setMultiDeleteModalOpen(false);
        setSelectedFilters(new Set());
        mutate();
      } catch (error) {
        toast.error(error?.response?.data?.message || "Delete failed");
      }
    }
  };

  return (
    <>
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.9; transform: scale(1.05); }
        }
        .image-preview-modal .modal-dialog {
          width: auto;
          max-width: min(96vw, 560px);
          margin: 0.75rem auto;
        }
        .image-preview-modal .modal-content {
          border-radius: 14px;
          overflow: hidden;
          border: 1px solid rgba(0, 0, 0, 0.06);
          box-shadow: 0 16px 48px rgba(15, 23, 42, 0.18);
        }
        .image-preview-modal .modal-header.image-preview-modal__head {
          padding: 6px 10px 6px 14px;
          min-height: 0;
          align-items: center;
        }
        .image-preview-modal .modal-header .image-preview-modal__title {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          line-height: 1.2;
        }
        .image-preview-modal .modal-header .btn-close {
          padding: 0.35rem;
          margin: 0;
          opacity: 0.85;
        }
        .image-preview-modal .modal-body.image-preview-modal__body {
          padding: 10px !important;
          background: #eef1f5;
          max-height: calc(100vh - 108px);
          max-height: calc(100dvh - 108px);
          overflow: auto;
          display: flex;
          align-items: center;
          justify-content: center;
          box-sizing: border-box;
        }
        .image-preview-modal .modal-body img {
          display: block;
          width: auto;
          height: auto;
          max-width: 100%;
          max-height: calc(100vh - 128px);
          max-height: calc(100dvh - 128px);
          object-fit: contain;
          object-position: center;
        }
      `}</style>
      <div className="card h-100 p-0 radius-12">
        <div 
          className="card-header border-bottom bg-base py-16 px-24 d-flex align-items-center flex-wrap gap-3 justify-content-between"
          style={{
            position: "sticky",
            top: "4.5rem",
            zIndex: 10,
            backgroundColor: "#ffffff",
            boxShadow: "0 2px 8px rgba(0, 0, 0, 0.05)",
            overflow: "visible",
          }}
        >
          <div className="d-flex align-items-center gap-3">
            <button
              onClick={handleBack}
              className="btn btn-light btn-sm d-flex align-items-center gap-2"
              title="Go back"
            >
              <Icon icon="mdi:arrow-left" className="icon text-xl" />
              Back
            </button>
            <h6 className="text-lg mb-0">{displayTitle || "Filters"}</h6>
          </div>
          <div className="d-flex align-items-center gap-2">
            {/* Filter by Enable Status */}
            <div className="position-relative">
              <select
                className="form-select form-select-sm"
                style={{ minWidth: "140px" }}
                value={isEnableFilter === null ? "all" : isEnableFilter ? "enable" : "disable"}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === "all") {
                    setIsEnableFilter(null);
                  } else if (value === "enable") {
                    setIsEnableFilter(true);
                  } else {
                    setIsEnableFilter(false);
                  }
                  setCurrentPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="enable">Enable</option>
                <option value="disable">Disable</option>
              </select>
            </div>
            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="btn btn-outline-secondary btn-sm px-3 py-2 d-flex align-items-center gap-2"
                title="Clear all filters"
              >
                <Icon icon="mdi:filter-off" className="icon" />
                Clear
              </button>
            )}
            <div className="position-relative" style={{ zIndex: 100 }}>
              <button
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(!menuOpen);
              }}
              className="btn btn-primary text-sm btn-sm px-12 py-12 radius-8 d-flex align-items-center justify-content-center"
              style={{ minWidth: "40px" }}
            >
              <Icon icon="mdi:equal" className="icon text-xl" />
            </button>
            
            {menuOpen && (
              <>
                <div
                  className="position-fixed top-0 start-0 w-100 h-100"
                  style={{ zIndex: 1040 }}
                  onClick={() => setMenuOpen(false)}
                />
                <div
                  className="dropdown-menu show"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: "absolute",
                    top: "100%",
                    right: "0",
                    minWidth: "220px",
                    zIndex: 1051,
                    boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
                    borderRadius: "8px",
                    border: "1px solid rgba(0,0,0,0.08)",
                    padding: "4px",
                    backgroundColor: "#ffffff",
                    marginTop: "8px",
                    display: "block",
                  }}
                >
                  {category_id !== "all" && (
                    <button
                      className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEditCategory();
                        setMenuOpen(false);
                      }}
                      style={{
                        transition: "all 0.2s ease",
                        width: "100%",
                        textAlign: "left",
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#f8f9fa";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }}
                    >
                      <Icon icon="mdi:pencil" className="icon text-lg text-warning" />
                      <span className="fw-medium">Edit Category</span>
                    </button>
                  )}
                  {category_id !== "all" && (
                    <button
                      className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        const listParams = new URLSearchParams();
                        if (category_name) listParams.set("name", category_name);
                        if (currentPage > 1) listParams.set("page", String(currentPage));
                        if (pageSize === "all") listParams.set("pageSize", "all");
                        else if (pageSize !== 24)
                          listParams.set("pageSize", String(pageSize));
                        if (isEnableFilter !== null) {
                          listParams.set("status", isEnableFilter ? "enable" : "disable");
                        }
                        const returnTo = searchParams.get("returnTo");
                        if (returnTo) listParams.set("returnTo", returnTo);
                        const ctypeNav = searchParams.get("ctype");
                        if (ctypeNav === "image" || ctypeNav === "video") {
                          listParams.set("ctype", ctypeNav);
                        }
                        const fromPath = `/category-list/${category_id}${listParams.toString() ? `?${listParams.toString()}` : ""}`;
                        const sortParams = new URLSearchParams();
                        if (category_name) sortParams.set("name", category_name);
                        if (ctypeNav === "image" || ctypeNav === "video") {
                          sortParams.set("ctype", ctypeNav);
                        }
                        sortParams.set("from", fromPath);
                        router.push(`/category-list/${category_id}/sort-order?${sortParams.toString()}`);
                      }}
                      style={{
                        transition: "all 0.2s ease",
                        width: "100%",
                        textAlign: "left",
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#f8f9fa";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }}
                    >
                      <Icon icon="mdi:sort-variant" className="icon text-lg text-secondary" />
                      <span className="fw-medium">Edit Sort Order</span>
                    </button>
                  )}
                  {category_id !== "all" && (
                    <button
                      type="button"
                      className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                      disabled={!packageName || setAddRequiredLoading || appsLoading}
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        handleSetAllAddRequired();
                      }}
                      style={{
                        transition: "all 0.2s ease",
                        width: "100%",
                        textAlign: "left",
                        border: "none",
                        background: "transparent",
                        cursor: !packageName || setAddRequiredLoading ? "not-allowed" : "pointer",
                        opacity: !packageName || setAddRequiredLoading ? 0.55 : 1,
                      }}
                      onMouseEnter={(e) => {
                        if (packageName && !setAddRequiredLoading) {
                          e.currentTarget.style.backgroundColor = "#f8f9fa";
                        }
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }}
                    >
                      <Icon icon="mdi:checkbox-marked-circle-outline" className="icon text-lg text-primary" />
                      <span className="fw-medium">
                        {setAddRequiredLoading ? "Updating…" : "Add required (all filters)"}
                      </span>
                    </button>
                  )}
                  {category_id !== "all" && (
                    <div
                      style={{
                        height: "1px",
                        backgroundColor: "#e9ecef",
                        margin: "4px 0",
                      }}
                    />
                  )}
                  <button
                    className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                    onClick={(e) => {
                      e.stopPropagation();
                      setBulkUploadOpen(true);
                      setMenuOpen(false);
                    }}
                    style={{
                      transition: "all 0.2s ease",
                      width: "100%",
                      textAlign: "left",
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = "#f8f9fa";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }}
                  >
                    <Icon icon="ic:baseline-cloud-upload" className="icon text-lg text-info" />
                    <span className="fw-medium">Bulk Upload</span>
                  </button>
                  {category_id !== "all" && (
                    <button
                      type="button"
                      className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        const q = new URLSearchParams();
                        if (category_name) q.set("name", category_name);
                        if (pageCategoryType) q.set("ctype", pageCategoryType);
                        const returnTo = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
                        q.set("returnTo", returnTo);
                        router.push(`/category-list/${category_id}/instagram-import?${q.toString()}`);
                      }}
                      style={{
                        transition: "all 0.2s ease",
                        width: "100%",
                        textAlign: "left",
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#f8f9fa";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }}
                    >
                      <Icon icon="mdi:instagram" className="icon text-lg" style={{ color: "#E1306C" }} />
                      <span className="fw-medium">Import from Instagram</span>
                    </button>
                  )}
                  {category_id !== "all" && isVideoCategory && (
                    <>
                      <div
                        style={{
                          height: "1px",
                          backgroundColor: "#e9ecef",
                          margin: "4px 0",
                        }}
                      />
                      <button
                        type="button"
                        className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleConvertFilterM3u8ThisCategory();
                        }}
                        disabled={isConvertingM3u8}
                        title={
                          m3u8Unlocked
                            ? "Convert pending m3u8 video filters in this category to mp4"
                            : "Disabled"
                        }
                        style={{
                          transition: "all 0.2s ease",
                          width: "100%",
                          textAlign: "left",
                          border: "none",
                          background: "transparent",
                          opacity: isConvertingM3u8 ? 0.6 : m3u8Unlocked ? 1 : 0.55,
                          cursor: isConvertingM3u8 ? "not-allowed" : "pointer",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = "#f8f9fa";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = "transparent";
                        }}
                      >
                        <Icon
                          icon={
                            isConvertingM3u8
                              ? "line-md:loading-twotone-loop"
                              : m3u8Unlocked
                                ? "mdi:video-switch-outline"
                                : "mdi:lock-outline"
                          }
                          className={`icon text-lg ${
                            isConvertingM3u8
                              ? "text-secondary"
                              : m3u8Unlocked
                                ? "text-success"
                                : "text-secondary"
                          }`}
                        />
                        <span className="fw-medium">
                          {isConvertingM3u8
                            ? "Converting m3u8 → mp4…"
                            : m3u8Unlocked
                              ? "Convert m3u8 → mp4 (this category)"
                              : "m3u8 → mp4 (disabled)"}
                        </span>
                      </button>
                    </>
                  )}
                  <div
                    style={{
                      height: "1px",
                      backgroundColor: "#e9ecef",
                      margin: "4px 0",
                    }}
                  />
                  <button
                    className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(true);
                      setMenuOpen(false);
                    }}
                    style={{
                      transition: "all 0.2s ease",
                      width: "100%",
                      textAlign: "left",
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = "#f8f9fa";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }}
                  >
                    <Icon icon="ic:baseline-plus" className="icon text-lg text-primary" />
                    <span className="fw-medium">Add New Filter</span>
                  </button>
                  <div
                    style={{
                      height: "1px",
                      backgroundColor: "#e9ecef",
                      margin: "4px 0",
                    }}
                  />
                  <button
                    className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleMultiDeleteMode();
                      setMenuOpen(false);
                    }}
                    style={{
                      transition: "all 0.2s ease",
                      width: "100%",
                      textAlign: "left",
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = "#f8f9fa";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }}
                  >
                    <Icon icon="mingcute:delete-2-line" className="icon text-lg text-danger" />
                    <span className="fw-medium">Multiple Delete</span>
                  </button>
                </div>
              </>
            )}
            </div>
          </div>
        </div>
        <div className="card-body p-24 pt-10">
          {appsLoading ? (
            <div className="col-12 text-center py-40">
              <div className="d-flex align-items-center justify-content-center gap-2">
                <div className="spinner-border spinner-border-sm text-primary" role="status" />
                <span className="text-muted">Loading app...</span>
              </div>
            </div>
          ) : !packageName ? (
            <div className="col-12 text-center py-40">
              <div className="d-flex flex-column align-items-center gap-2">
                <Icon icon="mdi:application" className="icon text-4xl text-muted" />
                <span className="text-muted">Select an app to manage filters</span>
                <span className="text-muted small">Use the app switcher at the top</span>
              </div>
            </div>
          ) : (
          <>
          {totalCount > 0 && (
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-3 mb-16 pb-16 border-bottom">
              <div className="text-muted text-sm">
                Showing <strong>{listRangeStart}</strong> to{" "}
                <strong>{listRangeEnd}</strong> of <strong>{totalCount}</strong>{" "}
                filters
              </div>
              <div className="d-flex align-items-center gap-3">
                <div className="d-flex align-items-center gap-2">
                  <label htmlFor="pageSize" className="text-sm text-muted mb-0">
                    Show:
                  </label>
                  <select
                    id="pageSize"
                    className="form-select form-select-sm"
                    style={{ minWidth: "92px" }}
                    value={pageSize === "all" ? "all" : pageSize}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPageSize(v === "all" ? "all" : Number(v));
                      setCurrentPage(1);
                    }}
                  >
                    <option value={8}>8</option>
                    <option value={12}>12</option>
                    <option value={24}>24</option>
                    <option value={48}>48</option>
                    <option value="all">All</option>
                  </select>
                </div>
                {pageSize !== "all" && (
                  <Pagination
                    currentPage={currentPage}
                    totalCount={totalCount}
                    pageSize={pageSize}
                    onPageChange={(page) => setCurrentPage(page)}
                  />
                )}
              </div>
            </div>
          )}
          <div className="row gy-4">
            {isLoading ? (
              <div className="col-12 text-center py-40">
                <div className="d-flex align-items-center justify-content-center gap-2">
                  <div className="spinner-border spinner-border-sm text-primary" role="status">
                    <span className="visually-hidden">Loading...</span>
                  </div>
                  <span className="text-muted">Loading filters...</span>
                </div>
              </div>
            ) : paginatedFilters.length === 0 ? (
              <div className="col-12 text-center py-40">
                <div className="d-flex flex-column align-items-center gap-2">
                  <Icon icon="mdi:image-off" className="icon text-4xl text-muted" />
                  <span className="text-muted">No filters found</span>
                  {isEnableFilter !== null && (
                    <button
                      className="btn btn-sm btn-outline-primary mt-2"
                      onClick={() => {
                        setIsEnableFilter(null);
                        setCurrentPage(1);
                      }}
                    >
                      Clear Filter
                    </button>
                  )}
                </div>
              </div>
            ) : (
              paginatedFilters.map((filter) => {
                const badge = filter.badgeId ? badges.find((b) => b._id === filter.badgeId) : null;
                const badgeName = badge?.name || filter.badgeName;
                const badgeColor = badge?.color || filter.badgeColor;
                const isPremium = filter.isPremium;
                const isEnabled = filter.isEnable ?? true;
                return (
                  <div key={filter._id} className="col-6 col-sm-4 col-lg-2">
                    <div className="card h-100 radius-12 p-0 overflow-hidden position-relative">
                      <div
                        style={{ aspectRatio: "2 / 3", overflow: "hidden" }}
                        className="card-body p-0 gradient-overlay bottom-0 start-0"
                      >
                        <div className="position-absolute start-0 top-0 p-10 z-1 d-flex flex-column gap-2">
                          {/* Multi-Delete Checkbox */}
                          {multiDeleteMode && (
                            <div
                              className="bg-white rounded-circle d-flex align-items-center justify-content-center"
                              style={{
                                width: "28px",
                                height: "28px",
                                boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
                                cursor: "pointer",
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFilterSelection(filter._id);
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={selectedFilters.has(filter._id)}
                                onChange={() => toggleFilterSelection(filter._id)}
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  width: "20px",
                                  height: "20px",
                                  cursor: "pointer",
                                }}
                              />
                            </div>
                          )}
                          {/* Premium Badge - Top Left Corner */}
                          {isPremium && (
                            <div
                              style={{
                                background: "linear-gradient(135deg, #FFD700 0%, #FFA500 100%)",
                                borderRadius: "6px",
                                padding: "4px 8px",
                                boxShadow: "0 2px 8px rgba(255, 215, 0, 0.4)",
                                animation: "pulse 2s ease-in-out infinite",
                              }}
                            >
                              <div className="d-flex align-items-center gap-1">
                                <Icon icon="mdi:crown" style={{ color: "#fff", fontSize: "12px" }} />
                                <span
                                  className="fw-bold"
                                  style={{ color: "#fff", fontSize: "10px", lineHeight: "1" }}
                                >
                                  PREMIUM
                                </span>
                              </div>
                            </div>
                          )}
                          {/* Toggle Switch */}
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => handleToggleFilterStatus(filter)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleToggleFilterStatus(filter);
                              }
                            }}
                            style={{
                              cursor: "pointer",
                            }}
                          >
                            <span
                              style={{
                                width: "28px",
                                height: "16px",
                                borderRadius: "999px",
                                backgroundColor: isEnabled ? "#23d58f" : "#6a6a6a",
                                display: "inline-flex",
                                alignItems: "center",
                                padding: "2px",
                                transition: "all 0.2s ease",
                                boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
                              }}
                            >
                              <span
                                style={{
                                  width: "12px",
                                  height: "12px",
                                  borderRadius: "50%",
                                  backgroundColor: "#ffffff",
                                  transform: isEnabled ? "translateX(12px)" : "translateX(0)",
                                  transition: "transform 0.2s ease",
                                  boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
                                }}
                              />
                            </span>
                          </div>
                          {/* Ads Required badge - user must view Ads to use this filter (mobile) */}
                          {filter.addRequired && (
                            <div
                              className="d-flex align-items-center gap-1"
                              style={{
                                background: "linear-gradient(135deg, #f97316 0%, #ea580c 100%)",
                                borderRadius: "6px",
                                padding: "4px 8px",
                                boxShadow: "0 2px 6px rgba(249,115,22,0.4)",
                              }}
                              title="User must view Ads to use this filter (mobile)"
                            >
                              <Icon icon="mdi:advertisements" style={{ color: "#fff", fontSize: "11px" }} />
                              <span className="fw-bold" style={{ color: "#fff", fontSize: "10px", lineHeight: "1" }}>
                                Ads
                              </span>
                            </div>
                          )}
                          {/* Prompt indicator — hover to read the full prompt */}
                          {typeof filter.prompt === "string" && filter.prompt.trim().length > 0 && (
                            <div
                              className="d-flex align-items-center gap-1"
                              style={{
                                background: "linear-gradient(135deg, #f59e0b 0%, #f97316 100%)",
                                borderRadius: "6px",
                                padding: "4px 8px",
                                boxShadow: "0 2px 6px rgba(245,158,11,0.4)",
                                maxWidth: "100%",
                              }}
                              title={filter.prompt}
                            >
                              <Icon
                                icon="mdi:lightbulb-on-outline"
                                style={{ color: "#fff", fontSize: "11px" }}
                              />
                              <span
                                className="fw-bold"
                                style={{ color: "#fff", fontSize: "10px", lineHeight: "1" }}
                              >
                                Prompt
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="position-absolute end-0 top-0 p-10 z-1">
                          {badgeName && (
                            <span
                              className="badge text-sm fw-semibold px-20 py-9 radius-4 text-white"
                              style={{ backgroundColor: badgeColor || "#6c757d" }}
                            >
                              {badgeName}
                            </span>
                          )}
                        </div>
                        {renderFilterThumbnail(filter)}
                        <div
                          className="position-absolute w-100 start-0 bottom-0 p-24 z-1"
                          style={{ pointerEvents: "none" }}
                        >
                          <div
                            className="d-flex align-items-center justify-content-between"
                            style={{ pointerEvents: "auto" }}
                          >
                            <h5 className="card-title text-white text-lg mb-6">{filter.name}</h5>
                            <div className="d-flex align-items-center gap-2">
                              <button
                                onClick={() => handleEdit(filter)}
                                className="w-32-px h-32-px me-8 bg-success-focus text-success-main rounded-circle d-inline-flex align-items-center justify-content-center"
                              >
                                <Icon icon="lucide:edit" />
                              </button>
                              <button
                                onClick={() => handleDeleteFilter(filter)}
                                className="w-32-px h-32-px me-8 bg-danger-focus text-danger-main rounded-circle d-inline-flex align-items-center justify-content-center"
                              >
                                <Icon icon="mingcute:delete-2-line" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          </>
          )}
        </div>
      </div>

      {/* Modal AddEditFilterModel */}
      <AddEditFilterModel
        open={open}
        setOpen={setOpen}
        rowData={rowData}
        setRowData={setRowData}
        isEdit={Object.keys(rowData).length > 0}
        fetchData={mutate}
        category_id={category_id}
        category_name={category_name}
        packageName={packageName}
        pageCategoryType={pageCategoryType}
      />

      {/* Modal Bulk Upload Filter */}
      <BulkUploadFilter
        open={bulkUploadOpen}
        setOpen={setBulkUploadOpen}
        category_id={category_id}
        category_name={category_name}
        packageName={packageName}
        categoryType={pageCategoryType}
        onSuccess={() => {
          mutate(); // Refresh the filter list after bulk upload
        }}
      />

      {/* Modal Edit Category */}
      <AddEditCategoryModel
        open={categoryEditOpen}
        setOpen={setCategoryEditOpen}
        rowData={categoryData}
        setRowData={setCategoryData}
        isEdit={true}
        fetchData={handleCategoryUpdate}
      />

      {/* Multiple Delete Modal */}
      <Modal
        show={multiDeleteModalOpen}
        onHide={handleCloseMultiDeleteModal}
        centered
        size="xl"
        className="modern-modal"
      >
        <Modal.Header
          closeButton
          className="border-0 pb-0"
          style={{
            background: "linear-gradient(135deg, rgba(241,65,108,0.15) 0%, rgba(255,87,34,0.15) 100%)",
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
                  background: "linear-gradient(135deg, #f1416c, #ff5722)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 12px rgba(241,65,108,0.3)",
                }}
              >
                <Icon icon="mdi:delete-multiple" className="text-white" style={{ fontSize: "20px" }} />
              </div>
              <div className="flex-grow-1">
                <h4 className="mb-0 fw-bold" style={{ color: "#2d3748", fontSize: "24px" }}>
                  Multiple Delete Filters
                </h4>
                <p className="mb-0 text-muted" style={{ fontSize: "13px" }}>
                  Select filters to delete
                </p>
              </div>
            </div>
          </div>
        </Modal.Header>
        <Modal.Body className="bg-light" style={{ padding: "28px", maxHeight: "70vh", overflowY: "auto" }}>
          {/* Select All Header */}
          <div className="d-flex align-items-center justify-content-between bg-white border-0 shadow-sm rounded-3 p-3 mb-4">
            <div className="d-flex align-items-center gap-3">
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="selectAllInModal"
                  checked={
                    selectedFilters.size === allFiltersForDelete.length && allFiltersForDelete.length > 0
                  }
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  style={{
                    width: "20px",
                    height: "20px",
                    cursor: "pointer",
                  }}
                />
                <label
                  className="form-check-label fw-bold ms-2"
                  htmlFor="selectAllInModal"
                  style={{ cursor: "pointer", fontSize: "15px" }}
                >
                  Select All
                </label>
              </div>
            </div>
            <div className="d-flex align-items-center gap-3">
              <span className="fw-bold text-primary" style={{ fontSize: "16px" }}>
                {selectedFilters.size} of {allFiltersForDelete.length} selected
              </span>
            </div>
          </div>

          {/* Filters Grid */}
          {isLoading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="text-muted mt-2">Loading filters...</p>
            </div>
          ) : allFiltersForDelete.length === 0 ? (
            <div className="text-center py-5">
              <Icon icon="mdi:image-off" className="text-muted" style={{ fontSize: "48px" }} />
              <p className="text-muted mt-2">No filters found</p>
            </div>
          ) : (
            <div className="row g-3">
              {allFiltersForDelete.map((filter) => {
                const isSelected = selectedFilters.has(filter._id);
                return (
                  <div key={filter._id} className="col-6 col-sm-4 col-lg-2">
                    <div
                      className={`card h-100 radius-12 p-0 overflow-hidden position-relative transition-all ${
                        isSelected
                          ? "border border-primary border-3 shadow-lg"
                          : "border border-neutral-200 hover-border-primary-300"
                      }`}
                      style={{
                        cursor: "pointer",
                        transform: isSelected ? "scale(1.02)" : "scale(1)",
                        transition: "all 0.2s ease",
                        backgroundColor: isSelected ? "#f0f4ff" : "#ffffff",
                      }}
                      onClick={() => toggleFilterSelection(filter._id)}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.transform = "scale(1.01)";
                          e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.1)";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.transform = "scale(1)";
                          e.currentTarget.style.boxShadow = "none";
                        }
                      }}
                    >
                      <div style={{ aspectRatio: "2 / 3", overflow: "hidden" }} className="position-relative">
                        {/* Checkbox Overlay */}
                        <div
                          className="position-absolute top-0 start-0 p-2 z-2"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFilterSelection(filter._id);
                          }}
                        >
                          <div
                            className={`rounded-circle d-flex align-items-center justify-content-center shadow-lg transition-all ${
                              isSelected ? "bg-primary" : "bg-white"
                            }`}
                            style={{
                              width: "36px",
                              height: "36px",
                              transition: "all 0.2s ease",
                            }}
                          >
                            {isSelected ? (
                              <Icon icon="mdi:check" className="text-white" style={{ fontSize: "20px" }} />
                            ) : (
                              <div
                                style={{
                                  width: "20px",
                                  height: "20px",
                                  border: "2px solid #6c757d",
                                  borderRadius: "4px",
                                  backgroundColor: "transparent",
                                }}
                              />
                            )}
                          </div>
                        </div>

                        {/* Premium Badge */}
                        {filter.isPremium && (
                          <div className="position-absolute top-0 end-0 p-2 z-2">
                            <div
                              style={{
                                background: "linear-gradient(135deg, #FFD700 0%, #FFA500 100%)",
                                borderRadius: "6px",
                                padding: "4px 8px",
                                boxShadow: "0 2px 8px rgba(255, 215, 0, 0.4)",
                              }}
                            >
                              <div className="d-flex align-items-center gap-1">
                                <Icon icon="mdi:crown" style={{ color: "#fff", fontSize: "12px" }} />
                                <span
                                  className="fw-bold"
                                  style={{ color: "#fff", fontSize: "10px", lineHeight: "1" }}
                                >
                                  PREMIUM
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Filter thumbnail: image or video */}
                        <div
                          className="w-100 h-100"
                          style={{
                            filter: isSelected ? "brightness(0.9)" : "brightness(1)",
                          }}
                        >
                          {renderFilterThumbnail(filter)}
                        </div>

                        {/* Overlay on select */}
                        {isSelected && (
                          <div
                            className="position-absolute top-0 start-0 w-100 h-100"
                            style={{
                              background:
                                "linear-gradient(135deg, rgba(72,127,255,0.15), rgba(35,213,143,0.15))",
                            }}
                          />
                        )}
                      </div>

                      {/* Filter Info */}
                      <div className={`p-3 transition-all ${isSelected ? "bg-primary-50" : "bg-white"}`}>
                        <h6
                          className={`mb-2 fw-semibold ${isSelected ? "text-primary" : "text-dark"}`}
                          style={{ fontSize: "14px" }}
                        >
                          {filter.name || "Unnamed Filter"}
                        </h6>
                        <div className="d-flex align-items-center gap-2 flex-wrap">
                          {filter.badgeName && (
                            <span
                              className="badge text-xs px-2 py-1 radius-4 text-white"
                              style={{ backgroundColor: filter.badgeColor || "#6c757d" }}
                            >
                              {filter.badgeName}
                            </span>
                          )}
                          {filter.isPremium && (
                            <span
                              className="badge text-xs px-2 py-1 radius-4"
                              style={{
                                background: "linear-gradient(135deg, #FFD700, #FFA500)",
                                color: "#fff",
                              }}
                            >
                              <Icon icon="mdi:crown" style={{ fontSize: "10px" }} className="me-1" />
                              Premium
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0" style={{ padding: "20px 28px", background: "#f8f9fa" }}>
          <button
            type="button"
            onClick={handleCloseMultiDeleteModal}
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
            type="button"
            onClick={handleDeleteMultipleFilters}
            className="btn border-0 rounded-3 px-4 py-2 fw-semibold text-white"
            disabled={selectedFilters.size === 0}
            style={{
              background:
                selectedFilters.size === 0 ? "#9ca3af" : "linear-gradient(135deg, #f1416c, #ff5722)",
              minWidth: "150px",
              transition: "all 0.2s ease",
              boxShadow: selectedFilters.size === 0 ? "none" : "0 4px 12px rgba(241,65,108,0.3)",
            }}
            onMouseEnter={(e) => {
              if (selectedFilters.size > 0) {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 6px 16px rgba(241,65,108,0.4)";
              }
            }}
            onMouseLeave={(e) => {
              if (selectedFilters.size > 0) {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 4px 12px rgba(241,65,108,0.3)";
              }
            }}
          >
            <Icon icon="mdi:delete" className="me-2" style={{ fontSize: "18px" }} />
            Delete {selectedFilters.size > 0 ? `${selectedFilters.size} ` : ""}Filter(s)
          </button>
        </Modal.Footer>
      </Modal>

      {/* Image / video preview modal */}
      <Modal
        show={!!mediaPreview}
        onHide={() => setMediaPreview(null)}
        centered
        className="image-preview-modal"
        contentClassName="border-0"
      >
        <Modal.Header
          closeButton
          closeVariant="white"
          className="border-0 image-preview-modal__head"
          style={{
            background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
          }}
        >
          <Modal.Title
            as="div"
            className="image-preview-modal__title text-white mb-0"
          >
            {mediaPreview?.isVideo ? "Video preview" : "Preview"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="image-preview-modal__body">
          {mediaPreview?.url &&
            (mediaPreview.isVideo ? (
              <video
                key={mediaPreview.url}
                src={mediaPreview.url}
                controls
                playsInline
                className="w-100"
                style={{ maxHeight: "80vh" }}
              />
            ) : (
              <img
                src={mediaPreview.url}
                alt=""
                decoding="async"
                draggable={false}
              />
            ))}
        </Modal.Body>
      </Modal>

      {/* Delete Filter Modal */}
      <DeleteFilterModal
        open={deleteModalOpen}
        setOpen={setDeleteModalOpen}
        filter={filterToDelete}
        onConfirm={handleConfirmDelete}
        loading={deleting}
      />

      {/* Scroll to Top Button */}
      <ScrollToTopButton />
    </>
  );
};

export default FiltersListLayer;
