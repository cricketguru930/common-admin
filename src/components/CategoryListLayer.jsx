"use client";

import axiosInstance from "@/axiosInstance/axiosInstance";
import { Icon } from "@iconify/react/dist/iconify.js";
import { useEffect, useState, useMemo } from "react";
import Swal from "sweetalert2";
import Pagination from "./common/Pagination";
import AddEditCategoryModel from "./model/AddEditCategoryModel";
import CategorySortOrder from "./model/CategorySortOrder";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import useCategoryList from "@/hook/useCategoryList";
import { useApp } from "@/context/AppContext";
import useSWR from "swr";
import { getBadges } from "@/services/badgeApi";
import { convertPendingFilterM3u8ToMp4 } from "@/services/filterConvertApi";
import { getImageUrl } from "@/lib/imageUtils";

const ScrollToTopButton = () => {
  const [showScrollToTop, setShowScrollToTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      if (window.pageYOffset > 300) {
        setShowScrollToTop(true);
      } else {
        setShowScrollToTop(false);
      }
    };

    window.addEventListener("scroll", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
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
      {showScrollToTop && (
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

// Helper: get appConfig for selected app from category.appConfigs
const getAppConfig = (category, packageName) => {
  if (!category?.appConfigs || !packageName) return null;
  return category.appConfigs.find((c) => c.packageName === packageName) || null;
};

/** Category applies to this app: either per-app row in `appConfigs`, or legacy flat `packageName`. */
const categoryBelongsToPackage = (category, packageName) => {
  if (!packageName) return false;
  if (getAppConfig(category, packageName)) return true;
  const pn = category?.packageName;
  return pn != null && String(pn).trim() === String(packageName).trim();
};

// Helper: get order from appConfigs or legacy order
const getOrder = (category, packageName) => {
  const appConfig = getAppConfig(category, packageName);
  if (appConfig != null && typeof appConfig.order === "number") return appConfig.order;
  const ord = category?.order;
  if (ord == null) return null;
  if (typeof ord === "number") return ord;
  if (typeof ord === "object" && packageName) {
    const v = ord[packageName];
    return typeof v === "number" ? v : null;
  }
  return null;
};

/** List column: image vs video (API `type`; legacy rows default to image). */
const getCategoryListType = (category) => {
  const raw = String(category?.type ?? "image").toLowerCase().trim();
  return raw === "video" ? "video" : "image";
};

/** URL `ctype`: image | video | all. Missing or invalid → default image (not "all"). */
const parseCategoryListCtype = (searchParams) => {
  if (!searchParams) return "image";
  const v = searchParams.get("ctype");
  if (v === "all") return null;
  if (v === "image" || v === "video") return v;
  return "image";
};

const CategoryListLayer = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { selectedApp, appsLoading } = useApp();

  const [typeFilter, setTypeFilter] = useState(() => parseCategoryListCtype(searchParams));

  useEffect(() => {
    setTypeFilter(parseCategoryListCtype(searchParams));
  }, [searchParams]);

  // Fetch categories for selected app (server filters by type when set)
  const { data, isLoading, error, mutate } = useCategoryList(typeFilter);
  const allCategories = data?.category_data || [];

  // Fetch badges for badgeId -> name/color lookup
  const { data: badges = [] } = useSWR("badges", getBadges, { revalidateOnFocus: false });

  const [currentPage, setCurrentPage] = useState(
    parseInt(searchParams.get("page")) || 1
  );
  const [pageSize, setPageSize] = useState(
    parseInt(searchParams.get("pageSize")) || 10
  );
  const [searchTerm, setSearchTerm] = useState(
    searchParams.get("search") || ""
  );
  const [isEnableFilter, setIsEnableFilter] = useState(
    searchParams.get("status") === "enable" ? true :
    searchParams.get("status") === "disable" ? false : null
  );
  const [isPremiumFilter, setIsPremiumFilter] = useState(
    searchParams.get("premium") === "true" ? true :
    searchParams.get("premium") === "false" ? false : null
  );

  const [open, setOpen] = useState(false);
  const [sortOrderOpen, setSortOrderOpen] = useState(false);
  const [rowData, setRowData] = useState({});
  const [menuOpen, setMenuOpen] = useState(false);

  /**
   * m3u8 → mp4 converter option.
   *
   * Safety lock: the option is disabled by default and only unlocks after **5 clicks**
   * while locked. State is kept in `useState` (no `localStorage`) so a hard refresh
   * re-locks it — matches the brief "when refresh page so again make it disable".
   */
  const M3U8_UNLOCK_CLICKS = 5;
  const [m3u8Unlocked, setM3u8Unlocked] = useState(false);
  const [m3u8UnlockClicks, setM3u8UnlockClicks] = useState(0);
  const [isConvertingM3u8, setIsConvertingM3u8] = useState(false);

  const handleConvertFilterM3u8 = async () => {
    if (isConvertingM3u8) return;

    if (!m3u8Unlocked) {
      /** Silent unlock — no toast. The 5-click gate is a hidden safety latch so
       *  an accidental click can't trigger the expensive conversion. The option
       *  only unlocks after the 5th click; the user has to click one more time
       *  (now labelled "Convert m3u8 → mp4") to actually fire the request. */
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
    const toastId = toast.loading("Converting pending m3u8 filters → mp4…");
    try {
      const resp = await convertPendingFilterM3u8ToMp4();
      const data = resp?.data || {};
      const total = data.total ?? 0;
      if (total === 0) {
        toast.success("No video filters pending m3u8 → mp4.", { id: toastId });
      } else {
        const succeeded = data.succeeded ?? 0;
        const failed = data.failed ?? 0;
        const skipped = data.skipped ?? 0;
        toast.success(
          `Processed ${total} filter(s): ${succeeded} saved, ${failed} failed, ${skipped} skipped.`,
          { id: toastId, duration: 6000 }
        );
      }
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

  useEffect(() => {
    if (typeFilter !== "video") {
      setM3u8Unlocked(false);
      setM3u8UnlockClicks(0);
    }
  }, [typeFilter]);

  // Filter, sort by order (appConfigs), then paginate
  const filteredAndSortedCategories = useMemo(() => {
    const pkg = selectedApp?.packageName;
    if (!pkg) return [];

    // Per-app `appConfigs` OR legacy flat `packageName` on the category document
    let result = allCategories.filter((c) => categoryBelongsToPackage(c, pkg));

    // Sort by order from appConfigs
    result.sort((a, b) => {
      const oa = getOrder(a, pkg);
      const ob = getOrder(b, pkg);
      if (oa != null && ob != null) return oa - ob;
      if (oa != null) return -1;
      if (ob != null) return 1;
      return 0;
    });

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      result = result.filter((c) => {
        const appCfg = getAppConfig(c, pkg);
        const badge = appCfg?.badgeId ? badges.find((b) => b._id === appCfg.badgeId) : null;
        const badgeName = badge?.name || c.badgeName || "";
        return (
          c.name?.toLowerCase().includes(q) ||
          badgeName?.toLowerCase().includes(q)
        );
      });
    }
    if (isEnableFilter !== null) {
      result = result.filter((c) => {
        const appCfg = getAppConfig(c, pkg);
        return (appCfg?.isEnable ?? c.isEnable) === isEnableFilter;
      });
    }
    if (isPremiumFilter !== null) {
      result = result.filter((c) => {
        const appCfg = getAppConfig(c, pkg);
        return (appCfg?.isPremium ?? c.isPremium) === isPremiumFilter;
      });
    }
    return result;
  }, [allCategories, selectedApp?.packageName, searchTerm, isEnableFilter, isPremiumFilter, badges]);

  const paginatedCategories = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedCategories.slice(start, start + pageSize);
  }, [filteredAndSortedCategories, currentPage, pageSize]);

  const totalCount = filteredAndSortedCategories.length;
  const totalPages = Math.ceil(totalCount / pageSize);

  useEffect(() => {
    const params = new URLSearchParams();
    if (currentPage > 1) params.set("page", currentPage.toString());
    if (pageSize !== 10) params.set("pageSize", pageSize.toString());
    if (searchTerm) params.set("search", searchTerm);
    if (isEnableFilter !== null) params.set("status", isEnableFilter ? "enable" : "disable");
    if (isPremiumFilter !== null) params.set("premium", isPremiumFilter ? "true" : "false");
    if (typeFilter === "image" || typeFilter === "video") params.set("ctype", typeFilter);
    else params.set("ctype", "all");
    const qs = params.toString();
    if (qs !== searchParams.toString()) {
      router.replace(qs ? `/category-list?${qs}` : "/category-list", { scroll: false });
    }
  }, [currentPage, pageSize, searchTerm, isEnableFilter, isPremiumFilter, typeFilter, router, searchParams]);

  // Reset to page 1 when filters change
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(1);
    }
  }, [totalPages, currentPage]);

  useEffect(() => {
    if (error) toast.error("Failed to fetch categories");
  }, [error]);

  const handleEdit = (record) => {
    setRowData(record);
    setOpen(true);
  };

  const handleDeleteCategory = async (row) => {
    let isSoftDelete = true;
    
    const { value: formValues } = await Swal.fire({
      icon: "warning",
      title: "Delete Category",
      html: `
        <div class="text-start">
          <p class="mb-3"><strong>${row?.name}</strong></p>
          <p class="mb-3 text-secondary">This will delete the category and all associated filters.</p>
          <div class="form-check mb-2">
            <input class="form-check-input" type="checkbox" id="permanentDelete" style="cursor: pointer;">
            <label class="form-check-label" for="permanentDelete" style="cursor: pointer;">
              Permanently delete (cannot be recovered)
            </label>
          </div>
          <small id="deleteHelper" class="text-success">
            ✓ Soft delete - can be restored later
          </small>
        </div>
      `,
      confirmButtonText: "Delete",
      confirmButtonColor: "#f1416c",
      showCancelButton: true,
      cancelButtonText: "Cancel",
      focusConfirm: false,
      didOpen: () => {
        const checkbox = document.getElementById("permanentDelete");
        const helper = document.getElementById("deleteHelper");
        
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
        await axiosInstance.delete(`admin/category/delete/${row?._id}`, {
          data: { isSoftDelete: formValues.isSoftDelete },
        });
        toast.success(
          formValues.isSoftDelete
            ? "Category soft deleted successfully"
            : "Category permanently deleted successfully"
        );
        mutate(); // Refresh data
      } catch (error) {
        toast.error(error?.response?.data?.message || "Delete failed");
      }
    }
  };

  const handleChangeStatus = async (row) => {
    const pkg = selectedApp?.packageName;
    const appCfg = getAppConfig(row, pkg);
    const currentOn = appCfg?.isEnable ?? row?.isEnable ?? true;
    const newVisible = !currentOn;

    Swal.fire({
      icon: "warning",
      title: `Are you sure you want to change ${row?.name}'s enabled state?`,
      confirmButtonText: "Yes, change it!",
      confirmButtonColor: "#f1416c",
      showCancelButton: true,
      cancelButtonText: "No, Cancel",
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          const payload = {
            isEnable: newVisible,
          };
          if (Array.isArray(row?.appConfigs) && row.appConfigs.length > 0 && pkg) {
            const existingConfigs = row.appConfigs;
            const otherConfigs = existingConfigs.filter((c) => c.packageName !== pkg);
            const currentCfg = appCfg || {
              packageName: pkg,
              isEnable: true,
              order: 0,
              badgeId: null,
              isPremium: false,
            };
            payload.appConfigs = [...otherConfigs, { ...currentCfg, isEnable: newVisible }];
          }
          await axiosInstance.put(`admin/category/update/${row?._id}`, payload);
          toast.success("Category updated successfully");
          mutate();
        } catch (error) {
          toast.error("Update failed");
        }
      },
    });
  };

  const handleNavigateToDetails = (category) => {
    const returnTo = `/category-list${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
    const params = new URLSearchParams();
    if (category?.name != null && String(category.name).length > 0) {
      params.set("name", String(category.name));
    }
    params.set("returnTo", returnTo);
    const listType = getCategoryListType(category);
    params.set("ctype", listType);
    router.push(`/category-list/${category._id}?${params.toString()}`);
  };


  const handleClearFilters = () => {
    setSearchTerm("");
    setIsEnableFilter(null);
    setIsPremiumFilter(null);
    setTypeFilter("image");
    setCurrentPage(1);
  };

  const hasActiveFilters =
    !!searchTerm ||
    isEnableFilter !== null ||
    isPremiumFilter !== null ||
    typeFilter !== "image";

  // Loading state while apps are loading (fixes: categories not showing on first reload)
  if (appsLoading) {
    return (
      <div className="card h-100 p-0 radius-12">
        <div className="card-body d-flex flex-column align-items-center justify-content-center py-5 px-5" style={{ minHeight: "400px" }}>
          <div className="spinner-border text-primary mb-3" style={{ width: "3rem", height: "3rem" }} role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="text-muted mb-0">Loading app...</p>
        </div>
      </div>
    );
  }

  // Empty state when no app selected (apps loaded but none selected)
  if (!selectedApp?.packageName) {
    return (
      <div className="card h-100 p-0 radius-12">
        <div className="card-body d-flex flex-column align-items-center justify-content-center py-5 px-5" style={{ minHeight: "400px" }}>
          <div
            className="d-flex align-items-center justify-content-center rounded-circle mb-4"
            style={{
              width: "100px",
              height: "100px",
              background: "linear-gradient(135deg, rgba(72,127,255,0.15) 0%, rgba(108,92,231,0.15) 100%)",
            }}
          >
            <Icon icon="mdi:application" style={{ fontSize: "48px", color: "#487FFF" }} />
          </div>
          <h5 className="fw-bold text-secondary mb-2">Select an app to manage categories</h5>
          <p className="text-muted text-center mb-0" style={{ maxWidth: "320px" }}>
            Choose an app from the switcher above to view and manage its categories. Each app has its own categories.
          </p>
          <div className="mt-4">
            <span
              className="badge rounded-pill px-4 py-2"
              style={{
                background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                color: "#fff",
                fontSize: "13px",
              }}
            >
              <Icon icon="mdi:arrow-up" className="me-2" />
              Use the app switcher at the top
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="card h-100 p-0 radius-12">
        <div 
          className="card-header border-bottom bg-base py-16 px-16 px-sm-24 category-list-header"
          style={{
            position: "sticky",
            top: "4.5rem",
            zIndex: 1,
            backgroundColor: "var(--bs-body-bg, #ffffff)",
            boxShadow: "0 2px 8px rgba(0, 0, 0, 0.05)",
          }}
        >
          <div className="d-flex flex-wrap align-items-center gap-3 justify-content-between w-100">
            <div className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center gap-3 flex-grow-1 min-w-0 order-0">
              <div className="navbar-search category-list-search flex-grow-1" style={{ minWidth: "0", maxWidth: "100%" }}>
                <input
                  type="text"
                  name="search"
                  placeholder="Search categories..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-100"
                />
                <Icon icon="ion:search-outline" className="icon" />
              </div>
              <div
                className="d-flex align-items-center gap-2 px-3 py-2 rounded-3 border flex-shrink-0 category-list-app-badge"
                style={{
                  background: "linear-gradient(135deg, rgba(72,127,255,0.06) 0%, rgba(108,92,231,0.06) 100%)",
                  borderColor: "rgba(72,127,255,0.25)",
                  minWidth: "0",
                }}
              >
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0"
                  style={{
                    width: "28px",
                    height: "28px",
                    fontSize: "12px",
                    background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                  }}
                >
                  {(selectedApp?.name || "?")[0]}
                </div>
                <div className="min-w-0">
                  <div className="fw-semibold text-truncate small" style={{ color: "#1F2937" }}>
                    {selectedApp?.name || "?"}
                  </div>
                  <code className="text-muted small text-truncate d-block" style={{ fontSize: "11px" }}>
                    {selectedApp?.packageName}
                  </code>
                </div>
              </div>
            </div>
            <div className="d-flex align-items-center gap-2 flex-wrap category-list-filters order-1">
            <div className="position-relative flex-grow-1 flex-sm-grow-0">
              <select
                className="form-select form-select-sm w-100"
                style={{ minWidth: "120px", maxWidth: "160px" }}
                aria-label="Filter by category type"
                value={typeFilter === "image" ? "image" : typeFilter === "video" ? "video" : "all"}
                onChange={(e) => {
                  const v = e.target.value;
                  setTypeFilter(v === "all" ? null : v === "video" ? "video" : "image");
                  setCurrentPage(1);
                }}
              >
                <option value="all">All types</option>
                <option value="image">Image</option>
                <option value="video">Video</option>
              </select>
            </div>
            <div className="position-relative flex-grow-1 flex-sm-grow-0">
              <select
                className="form-select form-select-sm w-100"
                style={{ minWidth: "120px", maxWidth: "160px" }}
                value={isEnableFilter === null ? "all" : isEnableFilter ? "enable" : "disable"}
                onChange={(e) => {
                  const v = e.target.value;
                  setIsEnableFilter(v === "all" ? null : v === "enable");
                  setCurrentPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="enable">Enable</option>
                <option value="disable">Disable</option>
              </select>
            </div>
            <div className="position-relative flex-grow-1 flex-sm-grow-0">
              <select
                className="form-select form-select-sm w-100"
                style={{ minWidth: "120px", maxWidth: "160px" }}
                value={
                  isPremiumFilter === null
                    ? "all"
                    : isPremiumFilter
                    ? "premium"
                    : "standard"
                }
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === "all") {
                    setIsPremiumFilter(null);
                  } else if (value === "premium") {
                    setIsPremiumFilter(true);
                  } else {
                    setIsPremiumFilter(false);
                  }
                  setCurrentPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="premium">Premium</option>
                <option value="standard">Standard</option>
              </select>
            </div>
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="btn btn-outline-secondary btn-sm px-3 py-2 d-flex align-items-center gap-2"
                title="Clear all filters"
              >
                <Icon icon="mdi:filter-off" className="icon" />
                <span className="d-none d-sm-inline">Clear</span>
              </button>
            )}
            <div className="position-relative">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="btn btn-primary text-sm btn-sm px-3 py-2 px-sm-12 py-sm-12 radius-8 d-flex align-items-center justify-content-center"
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
                    className="dropdown-menu show position-absolute end-0 mt-2"
                    style={{
                      minWidth: "220px",
                      zIndex: 1050,
                      boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
                      borderRadius: "8px",
                      border: "1px solid rgba(0,0,0,0.08)",
                      padding: "4px",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <button
                      className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                      onClick={() => {
                        setSortOrderOpen(true);
                        setMenuOpen(false);
                      }}
                      style={{
                        transition: "all 0.2s ease",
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
                    <div
                      style={{
                        height: "1px",
                        backgroundColor: "#e9ecef",
                        margin: "4px 0",
                      }}
                    />
                    <button
                      className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                      onClick={() => {
                        setOpen(true);
                        setRowData({});
                        setMenuOpen(false);
                      }}
                      style={{
                        transition: "all 0.2s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#f8f9fa";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }}
                    >
                      <Icon icon="ic:baseline-plus" className="icon text-lg text-primary" />
                      <span className="fw-medium">Add New Category</span>
                    </button>
                    {typeFilter === "video" && (
                      <>
                    <div
                      style={{
                        height: "1px",
                        backgroundColor: "#e9ecef",
                        margin: "4px 0",
                      }}
                    />
                    {/** m3u8 → mp4 option — 5-click unlock so it can't be triggered by accident.
                     *  Disabled look while locked; green icon once unlocked.
                     *  Shown only when the category list is filtered to Video categories. */}
                    <button
                      className="dropdown-item d-flex align-items-center gap-3 py-12 px-16 radius-6"
                      onClick={handleConvertFilterM3u8}
                      disabled={isConvertingM3u8}
                      title={
                        m3u8Unlocked
                          ? "Convert every pending m3u8 video filter to mp4"
                          : "Disabled"
                      }
                      style={{
                        transition: "all 0.2s ease",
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
                          ? "Convert m3u8 → mp4"
                          : "m3u8 → mp4 (disabled)"}
                      </span>
                    </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
            </div>
          </div>
        </div>
        <div className="card-body p-3 p-md-4">
          <div className="table-responsive scroll-sm overflow-auto">
            <table className="table bordered-table sm-table mb-0 table-category-list">
              <thead>
                <tr>
                  <th scope="col">
                    <div className="d-flex align-items-center gap-10">
                      <div className="form-check style-check d-flex align-items-center">
                        <input
                          className="form-check-input radius-4 border input-form-dark"
                          type="checkbox"
                          name="checkbox"
                          id="selectAll"
                        />
                      </div>
                      S.L
                    </div>
                  </th>
                  <th scope="col">Name</th>
                  <th scope="col">Background</th>
                  <th scope="col">Type</th>
                  <th scope="col">Badge</th>
                  <th scope="col">Premium</th>
                  <th scope="col">Enable</th>
                  <th scope="col" className="text-center">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="text-center">
                      Loading...
                    </td>
                  </tr>
                ) : (
                  <>
                    {/* All Filters Row - First Row */}
                    <tr
                      style={{
                        background: "linear-gradient(135deg, rgba(72,127,255,0.05) 0%, rgba(35,213,143,0.05) 100%)",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "linear-gradient(135deg, rgba(72,127,255,0.1) 0%, rgba(35,213,143,0.1) 100%)";
                        e.currentTarget.style.transform = "scale(1.01)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "linear-gradient(135deg, rgba(72,127,255,0.05) 0%, rgba(35,213,143,0.05) 100%)";
                        e.currentTarget.style.transform = "scale(1)";
                      }}
                      onClick={() => {
                        const returnTo = `/category-list${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
                        router.push(
                          `/category-list/all?name=All Filters&returnTo=${encodeURIComponent(returnTo)}`
                        );
                      }}
                    >
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <Icon icon="mdi:view-grid-outline" style={{ fontSize: "20px", color: "#487FFF" }} />
                          <span className="fw-bold" style={{ color: "#487FFF" }}>0</span>
                        </div>
                      </td>
                      <td>
                        <span className="text-md text-primary fw-bold d-flex align-items-center gap-2">
                          <Icon icon="mdi:filter-variant" style={{ fontSize: "18px" }} />
                          All Filters
                        </span>
                      </td>
                      <td>
                        <span className="text-secondary-light text-xs">—</span>
                      </td>
                      <td>
                        <span className="text-secondary-light text-xs">—</span>
                      </td>
                      <td>
                        <span className="badge bg-primary text-white">
                          <Icon icon="mdi:apps" className="icon text-xs me-1" />
                          All
                        </span>
                      </td>
                      <td>
                        <span className="text-secondary-light text-xs">-</span>
                      </td>
                      <td>
                        <span className="badge bg-success text-white">
                          <Icon icon="mdi:check-circle" className="icon text-xs me-1" />
                          Active
                        </span>
                      </td>
                      <td className="text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const returnTo = `/category-list${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
                            router.push(
                              `/category-list/all?name=All Filters&returnTo=${encodeURIComponent(returnTo)}`
                            );
                          }}
                          className="w-32-px h-32-px me-8 bg-info-focus text-info-600 rounded-circle d-inline-flex align-items-center justify-content-center"
                          style={{
                            transition: "all 0.2s ease",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = "scale(1.1)";
                            e.currentTarget.style.boxShadow = "0 4px 12px rgba(72,127,255,0.3)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = "scale(1)";
                            e.currentTarget.style.boxShadow = "none";
                          }}
                        >
                          <Icon icon="majesticons:eye-line" className="icon text-xl" />
                        </button>
                      </td>
                    </tr>
                    {/* Category Rows */}
                    {paginatedCategories.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center">
                          No category found
                        </td>
                      </tr>
                    ) : (
                      paginatedCategories.map((category, index) => {
                        const appCfg = getAppConfig(category, selectedApp?.packageName);
                        const listType = getCategoryListType(category);
                        const badge = appCfg?.badgeId ? badges.find((b) => b._id === appCfg.badgeId) : null;
                        const badgeName = badge?.name || category.badgeName;
                        const badgeColor = badge?.color || category.badgeColor;
                        const isPremium = appCfg?.isPremium ?? category.isPremium;
                        const enabledForApp = appCfg?.isEnable ?? category.isEnable ?? true;
                        const bgSrc = category?.categoryBackgroundImage
                          ? getImageUrl(category.categoryBackgroundImage)
                          : "";
                        return (
                    <tr key={category._id}>
                      <td>{(currentPage - 1) * pageSize + index + 1}</td>
                      <td className="align-middle">
                        <span className="text-md text-secondary-light fw-bold">
                          {category.name || "N/A"}
                        </span>
                      </td>
                      <td className="align-middle">
                        {bgSrc ? (
                          <button
                            type="button"
                            className="p-0 border-0 bg-transparent rounded-2 overflow-hidden d-block"
                            style={{
                              width: "56px",
                              height: "56px",
                              boxShadow: "0 0 0 1px rgba(0,0,0,0.08)",
                            }}
                            title="Category background"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(bgSrc, "_blank", "noopener,noreferrer");
                            }}
                          >
                            <img
                              src={bgSrc}
                              alt=""
                              className="w-100 h-100"
                              style={{ objectFit: "cover" }}
                              referrerPolicy="no-referrer"
                            />
                          </button>
                        ) : (
                          <span className="text-secondary-light text-xs">—</span>
                        )}
                      </td>
                      <td>
                        <span
                          className="badge fw-normal px-8 py-2 radius-6 text-secondary border bg-base"
                          style={{ fontSize: "0.7rem", fontWeight: 500 }}
                          title={listType === "video" ? "Video template category" : "Image face-swap category"}
                        >
                          {listType === "video" ? "Video" : "Image"}
                        </span>
                      </td>
                      <td>
                        {badgeName ? (
                          <span
                            className="badge text-xs px-12 py-4 radius-4 text-white"
                            style={{ backgroundColor: badgeColor || "#6c757d" }}
                          >
                            {badgeName}
                          </span>
                        ) : (
                          <span className="text-secondary-light text-xs">-</span>
                        )}
                      </td>
                      <td>
                        {isPremium ? (
                          <span className="badge bg-warning text-dark">
                            <Icon icon="mdi:star" className="icon text-xs me-1" />
                            Premium
                          </span>
                        ) : (
                          <span className="text-secondary-light text-xs">-</span>
                        )}
                      </td>
                      <td>
                        <div className="form-switch switch-primary d-flex align-items-center gap-3">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            role="switch"
                            id={`status-switch-${category._id}`}
                            checked={!!enabledForApp}
                            onChange={() => handleChangeStatus(category)}
                          />
                        </div>
                      </td>
                      <td className="text-center">
                        <button
                          onClick={() => handleNavigateToDetails(category)}
                          className="w-32-px h-32-px me-8 bg-info-focus text-info-600 rounded-circle d-inline-flex align-items-center justify-content-center"
                        >
                          <Icon icon="majesticons:eye-line" className="icon text-xl" />
                        </button>
                        <button
                          onClick={() => handleEdit(category)}
                          className="w-32-px h-32-px me-8 bg-success-focus text-success-main rounded-circle d-inline-flex align-items-center justify-content-center"
                        >
                          <Icon icon="lucide:edit" />
                        </button>
                        <button
                          onClick={() => handleDeleteCategory(category)}
                          className="w-32-px h-32-px me-8 bg-danger-focus text-danger-main rounded-circle d-inline-flex align-items-center justify-content-center"
                        >
                          <Icon icon="mingcute:delete-2-line" />
                        </button>
                      </td>
                    </tr>
                        );
                      })
                    )}
                  </>
                )}
              </tbody>
            </table>
          </div>

          <div className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center justify-content-end gap-2 mt-3 mt-md-4">
            <div className="d-flex align-items-center gap-2 order-sm-1">
              <label htmlFor="pageSize" className="mb-0 small">Show</label>
              <select
                id="pageSize"
                className="form-select"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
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

      {/* Modals */}
      <AddEditCategoryModel
        open={open}
        setOpen={setOpen}
        rowData={rowData}
        setRowData={setRowData}
        isEdit={Object.keys(rowData).length > 0}
        fetchData={mutate}
        initialMediaType={typeFilter}
      />

      <CategorySortOrder
        open={sortOrderOpen}
        setOpen={setSortOrderOpen}
        categoriesData={allCategories}
        onSuccess={() => {
          mutate();
        }}
      />

      {/* Scroll to Top Button */}
      <ScrollToTopButton />
    </>
  );
};

export default CategoryListLayer;
