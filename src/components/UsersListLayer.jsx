"use client";

import axiosInstance from "@/axiosInstance/axiosInstance";
import { Icon } from "@iconify/react/dist/iconify.js";
import moment from "moment";
import { useEffect, useMemo, useState, useRef } from "react";
import Swal from "sweetalert2";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Pagination from "./common/Pagination";
import toast from "react-hot-toast";
import useUsersList from "@/hook/useUsersList";
import EditCreditPointsModel from "./model/EditCreditPointsModel";
import { deleteUsers } from "@/services/userApi";
import DatePicker from "react-datepicker";
import Lottie from "lottie-react";
import "react-datepicker/dist/react-datepicker.css";
import { useApp } from "@/context/AppContext";

const UsersListLayer = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { selectedApp } = useApp();
  const packageName = selectedApp?.packageName;

  // Initialize state from URL params
  const [sortState, setSortState] = useState({
    field: searchParams.get("sortField") || null,
    order: searchParams.get("sortOrder") || null,
  });
  const [currentPage, setCurrentPage] = useState(
    parseInt(searchParams.get("page")) || 1
  );
  const [pageSize, setPageSize] = useState(
    parseInt(searchParams.get("pageSize")) || 10
  );
  const [searchTerm, setSearchTerm] = useState(
    searchParams.get("search") || ""
  );
  const [debouncedSearch, setDebouncedSearch] = useState(
    searchParams.get("search") || ""
  );
  const [dateFilter, setDateFilter] = useState(null);
  const [customDateRange, setCustomDateRange] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);
  const [showDateRangePicker, setShowDateRangePicker] = useState(false);
  const [profileAvatarAnimation, setProfileAvatarAnimation] = useState(null);

  // Load profile avatar animation
  useEffect(() => {
    fetch("/assets/animations/profile-avatar.json")
      .then((res) => res.json())
      .then((data) => setProfileAvatarAnimation(data))
      .catch((err) => console.error("Error loading profile avatar animation:", err));
  }, []);
  
  const dateParams = useMemo(() => {
    if (dateFilter === "dateRange" && dateRange?.startDate && dateRange?.endDate) {
      return {
        startDate: moment(dateRange.startDate).format("YYYY-MM-DD"),
        endDate: moment(dateRange.endDate).format("YYYY-MM-DD"),
      };
    } else if (dateFilter === "today") {
      const today = moment().format("YYYY-MM-DD");
      return { startDate: today, endDate: today };
    } else if (dateFilter === "yesterday") {
      const yesterday = moment().subtract(1, "day").format("YYYY-MM-DD");
      return { startDate: yesterday, endDate: yesterday };
    } else if (dateFilter === "custom" && customDateRange && customDateRange > 0) {
      const endDate = moment().format("YYYY-MM-DD");
      const startDate = moment().subtract(customDateRange - 1, "days").format("YYYY-MM-DD");
      return { startDate, endDate };
    }
    return {};
  }, [dateFilter, dateRange, customDateRange]);
  
  const [editCreditPointsModal, setEditCreditPointsModal] = useState({
    open: false,
    userId: null,
    creditPoints: 0,
    userName: "",
  });
  const [hoveredVisitsUserId, setHoveredVisitsUserId] = useState(null);
  const [clickedVisitsUserId, setClickedVisitsUserId] = useState(null);
  const [deleteMode, setDeleteMode] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState(new Set());
  const [deleting, setDeleting] = useState(false);

  const isInitialMount = useRef(true);

  const formatTimestampToIST = (isoString) =>
    moment.utc(isoString).utcOffset("+05:30").format("DD MMM YYYY, hh:mm A");

  // Close click-pinned tooltip on outside click or Escape
  useEffect(() => {
    if (!clickedVisitsUserId) return;
    const onDocClick = (e) => {
      if (!e.target.closest("[data-visits-tooltip-container]")) {
        setClickedVisitsUserId(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setClickedVisitsUserId(null);
    };
    document.addEventListener("click", onDocClick, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onDocClick, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [clickedVisitsUserId]);

  // Update URL params when state changes
  useEffect(() => {
    const params = new URLSearchParams();
    
    if (currentPage > 1) params.set("page", currentPage.toString());
    if (pageSize !== 10) params.set("pageSize", pageSize.toString());
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (dateParams.startDate) params.set("startDate", dateParams.startDate);
    if (dateParams.endDate) params.set("endDate", dateParams.endDate);
    if (sortState.field) params.set("sortField", sortState.field);
    if (sortState.order) params.set("sortOrder", sortState.order);

    const queryString = params.toString();
    const currentQuery = searchParams.toString();
    
    if (queryString !== currentQuery) {
      const newUrl = queryString ? `/users-list?${queryString}` : "/users-list";
      router.replace(newUrl, { scroll: false });
    }
  }, [currentPage, pageSize, debouncedSearch, dateParams, sortState.field, sortState.order, router, searchParams]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      if (!isInitialMount.current && searchTerm !== debouncedSearch) {
        setCurrentPage(1);
      }
    }, 500);

    return () => {
      clearTimeout(handler);
    };
  }, [searchTerm]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const sortObject = useMemo(() => {
    if (!sortState.field || !sortState.order) return null;
    return {
      [sortState.field]: sortState.order === "asc" ? 1 : -1,
    };
  }, [sortState]);

  const { data, error, isLoading, mutate } = useUsersList(
    currentPage,
    pageSize,
    sortObject,
    debouncedSearch,
    dateParams,
    packageName
  );

  useEffect(() => {
    if (error) toast.error("Failed to fetch users");
  }, [error]);

  const handleUserStatus = async (row) => {
    Swal.fire({
      icon: "warning",
      title: `Are you sure you want to ${row?.isBlock ? "unblock" : "block"} this user?`,
      confirmButtonText: "Yes, change it!",
      confirmButtonColor: "#f1416c",
      showCancelButton: true,
      cancelButtonText: "No, Cancel",
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          const updateUserBody = {
            isBlock: !row?.isBlock,
          };
          await axiosInstance.put(`admin/updateUser/${row?._id}`, updateUserBody);
          toast.success("User updated successfully");
          mutate();
        } catch (error) {
          toast.error(error?.message || "Failed to update user");
        }
      },
    });
  };

  const handleSort = (field) => {
    setSortState((prev) => {
      if (prev.field === field) {
        const nextOrder =
          prev.order === "asc" ? "desc" : prev.order === "desc" ? null : "asc";
        return { field: nextOrder ? field : null, order: nextOrder };
      }
      return { field, order: "asc" };
    });
  };

  const toggleDeleteMode = () => {
    if (deleteMode) {
      setSelectedUsers(new Set());
    }
    setDeleteMode(!deleteMode);
  };

  const toggleUserSelection = (userId) => {
    setSelectedUsers((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(userId)) {
        newSet.delete(userId);
      } else {
        newSet.add(userId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedUsers.size === userList.length) {
      setSelectedUsers(new Set());
    } else {
      setSelectedUsers(new Set(userList.map((u) => u._id)));
    }
  };

  const handleDeleteUsers = async () => {
    if (selectedUsers.size === 0) {
      toast.error("Please select at least one user to delete");
      return;
    }

    const { value } = await Swal.fire({
      icon: "warning",
      title: "Delete Users?",
      html: `Are you sure you want to delete <strong>${selectedUsers.size}</strong> user(s)?<br/><span class="text-muted small">This action cannot be undone.</span>`,
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!value) return;

    setDeleting(true);
    try {
      await deleteUsers({
        userIds: Array.from(selectedUsers),
      });
      toast.success(`Successfully deleted ${selectedUsers.size} user(s)`);
      setSelectedUsers(new Set());
      setDeleteMode(false);
      mutate();
    } catch (error) {
      console.error("Error deleting users:", error);
      toast.error(error?.response?.data?.message || "Failed to delete users");
    } finally {
      setDeleting(false);
    }
  };

  const userList = data?.User_data || [];
  const totalCount = data?.state?.total || 0;

  return (
    <>
      {/* Modern Header with Filters */}
      <div className="card radius-12 border-0 shadow-sm mb-4">
        <div
          className="card-header border-bottom bg-base px-24 px-sm-16"
          style={{
            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.05) 0%, rgba(108, 92, 231, 0.05) 100%)",
            borderBottom: "1px solid rgba(72, 127, 255, 0.1)",
            paddingTop: "8px",
            paddingBottom: "8px",
          }}
        >
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
            <div className="d-flex align-items-center gap-3">
              {profileAvatarAnimation ? (
                <div
                  style={{
                    width: "120px",
                    height: "120px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Lottie 
                    animationData={profileAvatarAnimation} 
                    loop={true}
                    style={{ width: "100%", height: "100%" }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "12px",
                    background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon
                    icon="gridicons:multiple-users"
                    style={{ fontSize: "24px", color: "#fff" }}
                  />
                </div>
              )}
              <div>
                <h5 className="mb-0 fw-bold" style={{ color: "#1F2937", fontSize: "20px" }}>
                  Users Management
                </h5>
                <p className="mb-0 text-muted" style={{ fontSize: "13px" }}>
                  Manage and monitor all users
                </p>
              </div>
            </div>
            <div className="d-flex align-items-center gap-2">
              {deleteMode ? (
                <>
                  <button
                    type="button"
                    onClick={toggleDeleteMode}
                    className="btn btn-light d-flex align-items-center gap-2"
                    style={{
                      borderRadius: "10px",
                      padding: "10px 20px",
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      border: "1px solid #E5E7EB",
                    }}
                    disabled={deleting}
                  >
                    <Icon icon="mdi:close" style={{ fontSize: "18px" }} />
                    Cancel
                  </button>
                  {selectedUsers.size > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteUsers}
                      className="btn btn-danger d-flex align-items-center gap-2"
                      style={{
                        borderRadius: "10px",
                        padding: "10px 20px",
                        fontSize: "0.875rem",
                        fontWeight: 600,
                        background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                        border: "none",
                        boxShadow: "0 4px 12px rgba(239, 68, 68, 0.35)",
                      }}
                      disabled={deleting}
                    >
                      {deleting ? (
                        <>
                          <div className="spinner-border spinner-border-sm" style={{ width: "16px", height: "16px" }} />
                          Deleting...
                        </>
                      ) : (
                        <>
                          <Icon icon="mdi:delete" style={{ fontSize: "18px" }} />
                          Delete ({selectedUsers.size})
                        </>
                      )}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={toggleDeleteMode}
                    className="btn btn-outline-danger d-flex align-items-center gap-2"
                    disabled={userList.length === 0 || isLoading}
                    style={{
                      borderRadius: "10px",
                      padding: "10px 20px",
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      border: "2px solid #ef4444",
                      color: userList.length === 0 || isLoading ? "#9CA3AF" : "#ef4444",
                      backgroundColor: "transparent",
                      cursor: userList.length === 0 || isLoading ? "not-allowed" : "pointer",
                      opacity: userList.length === 0 || isLoading ? 0.5 : 1,
                    }}
                    onMouseEnter={(e) => {
                      if (userList.length > 0 && !isLoading && !e.currentTarget.disabled) {
                        e.currentTarget.style.backgroundColor = "rgba(239, 68, 68, 0.1)";
                        e.currentTarget.style.color = "#ef4444";
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (userList.length > 0 && !isLoading && !e.currentTarget.disabled) {
                        e.currentTarget.style.backgroundColor = "transparent";
                        e.currentTarget.style.color = "#ef4444";
                      }
                    }}
                  >
                    <Icon icon="mdi:delete-outline" style={{ fontSize: "18px" }} />
                    Delete
                  </button>
                  <div
                    className="d-flex align-items-center gap-2 px-3 py-2 radius-8"
                    style={{
                      background: "rgba(72, 127, 255, 0.1)",
                      border: "1px solid rgba(72, 127, 255, 0.2)",
                    }}
                  >
                    <Icon icon="mdi:account-group" style={{ fontSize: "20px", color: "#487FFF" }} />
                    <span className="fw-bold" style={{ color: "#487FFF", fontSize: "16px" }}>
                      {totalCount.toLocaleString()}
                    </span>
                    <span className="text-muted" style={{ fontSize: "13px" }}>Total Users</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Delete Mode Header */}
          {deleteMode && userList.length > 0 && (
            <div
              className="mb-3 p-3 rounded-3 d-flex align-items-center justify-content-between"
              style={{
                background: "linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.1) 100%)",
                border: "2px solid rgba(239, 68, 68, 0.2)",
              }}
            >
              <div className="d-flex align-items-center gap-3">
                <div
                  className="form-check"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="selectAllUsers"
                    checked={selectedUsers.size === userList.length && userList.length > 0}
                    onChange={handleSelectAll}
                    style={{
                      width: "20px",
                      height: "20px",
                      cursor: "pointer",
                      accentColor: "#ef4444",
                    }}
                  />
                  <label
                    className="form-check-label fw-bold mb-0"
                    htmlFor="selectAllUsers"
                    style={{ cursor: "pointer", fontSize: "0.9375rem", color: "#1F2937" }}
                  >
                    Select All
                  </label>
                </div>
                <span className="fw-semibold" style={{ color: "#ef4444", fontSize: "0.9375rem" }}>
                  {selectedUsers.size} of {userList.length} selected
                </span>
              </div>
            </div>
          )}

          {/* Search and Date Filter Row */}
          <div className="row g-3">
            <div className="col-12 col-md-6 col-lg-4">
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
                  className="form-control ps-5"
                  placeholder="Search by location..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    borderRadius: "8px",
                    border: "1px solid #E5E7EB",
                    fontSize: "14px",
                    height: "40px",
                  }}
                />
              </div>
            </div>

            {/* Date Filter Dropdown */}
            <div className="col-12 col-md-6 col-lg-3">
              <div className="position-relative">
                <Icon
                  icon="mdi:calendar-clock"
                  style={{
                    position: "absolute",
                    left: "12px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    fontSize: "16px",
                    color: "#9CA3AF",
                    zIndex: 1,
                  }}
                />
                <select
                  className="form-select ps-5"
                  value={dateFilter || "all"}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === "all") {
                      setDateFilter(null);
                      setShowCustomDatePicker(false);
                      setShowDateRangePicker(false);
                    } else if (value === "custom") {
                      setShowCustomDatePicker(true);
                      setShowDateRangePicker(false);
                      setDateFilter("custom");
                    } else if (value === "dateRange") {
                      setShowDateRangePicker(true);
                      setShowCustomDatePicker(false);
                      setDateFilter("dateRange");
                    } else {
                      setDateFilter(value);
                      setShowCustomDatePicker(false);
                      setShowDateRangePicker(false);
                    }
                  }}
                  style={{
                    borderRadius: "8px",
                    border: "1px solid #E5E7EB",
                    fontSize: "14px",
                    height: "40px",
                    cursor: "pointer",
                    appearance: "none",
                    WebkitAppearance: "none",
                    MozAppearance: "none",
                    backgroundImage: "none",
                    paddingRight: "30px",
                  }}
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="custom">Last N Days</option>
                  <option value="dateRange">Custom Range</option>
                </select>
                <Icon
                  icon="mdi:chevron-down"
                  style={{
                    position: "absolute",
                    right: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    fontSize: "16px",
                    color: "#6B7280",
                    pointerEvents: "none",
                    zIndex: 2,
                  }}
                />
              </div>
            </div>

            {/* Last N Days Input */}
            {(showCustomDatePicker || dateFilter === "custom") && (
              <div className="col-12 col-md-6 col-lg-3">
                <div className="position-relative">
                  <Icon
                    icon="mdi:numeric"
                    style={{
                      position: "absolute",
                      left: "12px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      fontSize: "16px",
                      color: "#9CA3AF",
                      zIndex: 1,
                    }}
                  />
                  <input
                    type="number"
                    className="form-control ps-5"
                    placeholder="Enter days"
                    min="1"
                    value={customDateRange || ""}
                    onChange={(e) => {
                      const days = e.target.value ? parseInt(e.target.value) : null;
                      if (days && days > 0) {
                        setCustomDateRange(days);
                        setDateFilter("custom");
                      } else {
                        setCustomDateRange(null);
                        setDateFilter(null);
                      }
                    }}
                    style={{
                      borderRadius: "8px",
                      border: "1px solid #E5E7EB",
                      fontSize: "14px",
                      height: "40px",
                    }}
                  />
                </div>
              </div>
            )}

            {/* Date Range Picker */}
            {(showDateRangePicker || dateFilter === "dateRange") && (
              <div className="col-12 col-md-12 col-lg-5">
                <div className="d-flex gap-2 align-items-center flex-column flex-md-row">
                  <div className="position-relative flex-grow-1 w-100">
                    <Icon
                      icon="mdi:calendar-start"
                      style={{
                        position: "absolute",
                        left: "12px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        fontSize: "16px",
                        color: "#9CA3AF",
                        zIndex: 1,
                      }}
                    />
                    <DatePicker
                      selected={dateRange?.startDate || null}
                      onChange={(date) => {
                        setShowDateRangePicker(true);
                        setDateRange({
                          startDate: date,
                          endDate: dateRange?.endDate || null,
                        });
                        if (date && !dateRange?.endDate) {
                          setDateFilter("dateRange");
                        }
                      }}
                      selectsStart
                      startDate={dateRange?.startDate || null}
                      endDate={dateRange?.endDate || null}
                      placeholderText="Start Date"
                      className="form-control ps-5"
                      dateFormat="MMM dd, yyyy"
                      style={{
                        borderRadius: "8px",
                        border: "1px solid #E5E7EB",
                        fontSize: "14px",
                        height: "40px",
                        width: "100%",
                      }}
                    />
                  </div>
                  <Icon
                    icon="mdi:arrow-right"
                    className="d-none d-md-inline"
                    style={{ fontSize: "20px", color: "#9CA3AF" }}
                  />
                  <div className="position-relative flex-grow-1 w-100">
                    <Icon
                      icon="mdi:calendar-end"
                      style={{
                        position: "absolute",
                        left: "12px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        fontSize: "16px",
                        color: "#9CA3AF",
                        zIndex: 1,
                      }}
                    />
                    <DatePicker
                      selected={dateRange?.endDate || null}
                      onChange={(date) => {
                        setShowDateRangePicker(true);
                        setDateRange({
                          startDate: dateRange?.startDate || null,
                          endDate: date,
                        });
                        if (date && dateRange?.startDate) {
                          setDateFilter("dateRange");
                        }
                      }}
                      selectsEnd
                      startDate={dateRange?.startDate || null}
                      endDate={dateRange?.endDate || null}
                      minDate={dateRange?.startDate || null}
                      placeholderText="End Date"
                      className="form-control ps-5"
                      dateFormat="MMM dd, yyyy"
                      style={{
                        borderRadius: "8px",
                        border: "1px solid #E5E7EB",
                        fontSize: "14px",
                        height: "40px",
                        width: "100%",
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Clear Filter Button */}
            {(dateFilter || customDateRange || dateRange) && (
              <div className="col-12 col-md-6 col-lg-auto">
                <button
                  className="btn btn-outline-secondary w-100"
                  onClick={() => {
                    setDateFilter(null);
                    setCustomDateRange(null);
                    setDateRange(null);
                    setShowCustomDatePicker(false);
                    setShowDateRangePicker(false);
                  }}
                  style={{
                    borderRadius: "8px",
                    fontSize: "13px",
                    height: "40px",
                  }}
                >
                  <Icon icon="mdi:close" style={{ fontSize: "16px", marginRight: "4px" }} />
                  Clear Filter
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modern Table Card */}
      <div className="card radius-12 border-0 shadow-sm">
        <div className="card-body p-0">
          {isLoading ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "400px" }}>
              <div className="text-center">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-3 text-muted">Loading users...</p>
              </div>
            </div>
          ) : error ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "400px" }}>
              <div className="text-center">
                <Icon icon="mdi:alert-circle" style={{ fontSize: "48px", color: "#EF4444" }} />
                <p className="mt-3 text-danger">Failed to load users</p>
              </div>
            </div>
          ) : userList.length === 0 ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "400px" }}>
              <div className="text-center">
                <Icon icon="mdi:account-off" style={{ fontSize: "48px", color: "#9CA3AF" }} />
                <p className="mt-3 text-muted">No users found</p>
              </div>
            </div>
          ) : (
            <div className="table-responsive">
              <table
                className="table table-hover mb-0"
                style={{
                  borderCollapse: "separate",
                  borderSpacing: "0",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "linear-gradient(135deg, rgba(72, 127, 255, 0.08) 0%, rgba(108, 92, 231, 0.08) 100%)",
                    }}
                  >
                    {deleteMode && (
                      <th
                        scope="col"
                        style={{
                          padding: "16px 20px",
                          fontSize: "13px",
                          fontWeight: "600",
                          color: "#374151",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px",
                          borderBottom: "2px solid #E5E7EB",
                          width: "50px",
                        }}
                      >
                        <div className="d-flex align-items-center justify-content-center">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            checked={selectedUsers.size === userList.length && userList.length > 0}
                            onChange={handleSelectAll}
                            style={{
                              width: "18px",
                              height: "18px",
                              cursor: "pointer",
                              accentColor: "#ef4444",
                            }}
                          />
                        </div>
                      </th>
                    )}
                    <th
                      scope="col"
                      style={{
                        padding: "16px 20px",
                        fontSize: "13px",
                        fontWeight: "600",
                        color: "#374151",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        borderBottom: "2px solid #E5E7EB",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                      onClick={() => handleSort("createdAt")}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:calendar" style={{ fontSize: "16px" }} />
                        <span>Join Date</span>
                        {sortState.field === "createdAt" ? (
                          sortState.order === "asc" ? (
                            <Icon icon="mdi:chevron-up" style={{ fontSize: "18px" }} />
                          ) : (
                            <Icon icon="mdi:chevron-down" style={{ fontSize: "18px" }} />
                          )
                        ) : (
                          <Icon icon="mdi:chevron-up-down" style={{ fontSize: "16px", color: "#9CA3AF" }} />
                        )}
                      </div>
                    </th>
                    <th
                      scope="col"
                      style={{
                        padding: "16px 20px",
                        fontSize: "13px",
                        fontWeight: "600",
                        color: "#374151",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        borderBottom: "2px solid #E5E7EB",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:map-marker" style={{ fontSize: "16px" }} />
                        <span>Location</span>
                      </div>
                    </th>
                    <th
                      scope="col"
                      style={{
                        padding: "16px 20px",
                        fontSize: "13px",
                        fontWeight: "600",
                        color: "#374151",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        borderBottom: "2px solid #E5E7EB",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:star-circle" style={{ fontSize: "16px" }} />
                        <span>Credit Points</span>
                      </div>
                    </th>
                    <th
                      scope="col"
                      style={{
                        padding: "16px 20px",
                        fontSize: "13px",
                        fontWeight: "600",
                        color: "#374151",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        borderBottom: "2px solid #E5E7EB",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                      onClick={() => handleSort("creationCount.image")}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:image-multiple" style={{ fontSize: "16px" }} />
                        <span>Creation</span>
                        {sortState.field === "creationCount.image" ? (
                          sortState.order === "asc" ? (
                            <Icon icon="mdi:chevron-up" style={{ fontSize: "18px" }} />
                          ) : (
                            <Icon icon="mdi:chevron-down" style={{ fontSize: "18px" }} />
                          )
                        ) : (
                          <Icon icon="mdi:chevron-up-down" style={{ fontSize: "16px", color: "#9CA3AF" }} />
                        )}
                      </div>
                    </th>
                    <th
                      scope="col"
                      style={{
                        padding: "16px 20px",
                        fontSize: "13px",
                        fontWeight: "600",
                        color: "#374151",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        borderBottom: "2px solid #E5E7EB",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                      onClick={() => handleSort("appOpenCount")}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:cellphone" style={{ fontSize: "16px" }} />
                        <span>Visits</span>
                        {sortState.field === "appOpenCount" ? (
                          sortState.order === "asc" ? (
                            <Icon icon="mdi:chevron-up" style={{ fontSize: "18px" }} />
                          ) : (
                            <Icon icon="mdi:chevron-down" style={{ fontSize: "18px" }} />
                          )
                        ) : (
                          <Icon icon="mdi:chevron-up-down" style={{ fontSize: "16px", color: "#9CA3AF" }} />
                        )}
                      </div>
                    </th>
                    <th
                      scope="col"
                      className="text-center"
                      style={{
                        padding: "16px 20px",
                        fontSize: "13px",
                        fontWeight: "600",
                        color: "#374151",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        borderBottom: "2px solid #E5E7EB",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <Icon icon="mdi:account-check" style={{ fontSize: "16px", marginRight: "6px" }} />
                      Status
                    </th>
                    <th
                      scope="col"
                      className="text-center"
                      style={{
                        padding: "16px 20px",
                        fontSize: "13px",
                        fontWeight: "600",
                        color: "#374151",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        borderBottom: "2px solid #E5E7EB",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {userList.map((user, index) => {
                    const isSelected = selectedUsers.has(user._id);
                    return (
                      <tr
                        key={user._id}
                        style={{
                          borderBottom: "1px solid #F3F4F6",
                          transition: "all 0.2s ease",
                          backgroundColor: isSelected ? "rgba(239, 68, 68, 0.05)" : index % 2 === 0 ? "#fff" : "#FAFBFC",
                          borderLeft: isSelected ? "3px solid #ef4444" : "none",
                        }}
                        onMouseEnter={(e) => {
                          if (!deleteMode) {
                            e.currentTarget.style.backgroundColor = "#F9FAFB";
                            e.currentTarget.style.transform = "scale(1.01)";
                            e.currentTarget.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.05)";
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!deleteMode) {
                            e.currentTarget.style.backgroundColor = index % 2 === 0 ? "#fff" : "#FAFBFC";
                            e.currentTarget.style.transform = "scale(1)";
                            e.currentTarget.style.boxShadow = "none";
                          }
                        }}
                      >
                        {deleteMode && (
                          <td className="text-center" style={{ padding: "16px 20px" }}>
                            <div
                              className="d-flex align-items-center justify-content-center"
                              style={{
                                width: "24px",
                                height: "24px",
                                margin: "0 auto",
                              }}
                            >
                              <div
                                className="d-flex align-items-center justify-content-center rounded-circle"
                                style={{
                                  width: "24px",
                                  height: "24px",
                                  background: isSelected ? "#ef4444" : "#fff",
                                  border: `2px solid ${isSelected ? "#ef4444" : "#D1D5DB"}`,
                                  cursor: "pointer",
                                  transition: "all 0.2s ease",
                                  boxShadow: isSelected ? "0 2px 8px rgba(239, 68, 68, 0.3)" : "0 1px 3px rgba(0, 0, 0, 0.1)",
                                }}
                                onClick={() => toggleUserSelection(user._id)}
                                onMouseEnter={(e) => {
                                  if (!isSelected) {
                                    e.currentTarget.style.borderColor = "#ef4444";
                                    e.currentTarget.style.transform = "scale(1.15)";
                                    e.currentTarget.style.boxShadow = "0 2px 6px rgba(239, 68, 68, 0.2)";
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  if (!isSelected) {
                                    e.currentTarget.style.borderColor = "#D1D5DB";
                                    e.currentTarget.style.transform = "scale(1)";
                                    e.currentTarget.style.boxShadow = "0 1px 3px rgba(0, 0, 0, 0.1)";
                                  }
                                }}
                              >
                                {isSelected && (
                                  <Icon icon="mdi:check" style={{ fontSize: "16px", color: "#fff", fontWeight: "bold" }} />
                                )}
                              </div>
                            </div>
                          </td>
                        )}
                        <td
                        style={{
                          padding: "16px 20px",
                          fontSize: "14px",
                          color: "#1F2937",
                          fontWeight: "500",
                        }}
                      >
                        <div className="d-flex align-items-center gap-2">
                          <Icon
                            icon="mdi:calendar-clock"
                            style={{ fontSize: "18px", color: "#9CA3AF" }}
                          />
                          <span>{moment(user.createdAt).local().format("DD MMM YYYY hh:mm A")}</span>
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "16px 20px",
                          fontSize: "14px",
                          color: "#1F2937",
                        }}
                      >
                        <div className="d-flex align-items-center gap-2">
                          <Icon
                            icon="mdi:map-marker"
                            style={{ fontSize: "18px", color: "#10B981" }}
                          />
                          <span className="text-truncate" style={{ maxWidth: "200px" }}>
                            {user?.deviceInfo?.location || "N/A"}
                          </span>
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "16px 20px",
                          fontSize: "14px",
                          color: "#1F2937",
                        }}
                      >
                        <div className="d-flex align-items-center gap-2">
                          <div
                            style={{
                              minWidth: "60px",
                              padding: "6px 12px",
                              borderRadius: "8px",
                              background: "linear-gradient(135deg, rgba(245, 158, 11, 0.1) 0%, rgba(251, 191, 36, 0.1) 100%)",
                              border: "1px solid rgba(245, 158, 11, 0.2)",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <Icon
                              icon="mdi:star"
                              style={{ fontSize: "16px", color: "#F59E0B" }}
                            />
                            <span className="fw-bold" style={{ color: "#92400E" }}>
                              {user.creditPoints || 0}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditCreditPointsModal({
                                open: true,
                                userId: user._id,
                                creditPoints: user.creditPoints || 0,
                                userName: user?.deviceInfo?.location || "User",
                              });
                            }}
                            className="btn btn-sm p-0"
                            style={{
                              background: "transparent",
                              border: "none",
                              padding: "4px",
                              cursor: "pointer",
                              borderRadius: "6px",
                              transition: "all 0.2s ease",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = "rgba(72, 127, 255, 0.1)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = "transparent";
                            }}
                            title="Edit Credit Points"
                          >
                            <Icon
                              icon="lucide:edit"
                              style={{ fontSize: "18px", color: "#487FFF" }}
                            />
                          </button>
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "16px 20px",
                          fontSize: "14px",
                          color: "#1F2937",
                        }}
                      >
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 12px",
                            borderRadius: "8px",
                            background: "linear-gradient(135deg, rgba(236, 72, 153, 0.1) 0%, rgba(219, 39, 119, 0.1) 100%)",
                            border: "1px solid rgba(236, 72, 153, 0.2)",
                          }}
                        >
                          <Icon
                            icon="mdi:image-multiple"
                            style={{ fontSize: "16px", color: "#EC4899" }}
                          />
                          <span className="fw-bold" style={{ color: "#9F1239" }}>
                            {user?.creationCount?.image ?? 0}
                          </span>
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "16px 20px",
                          fontSize: "14px",
                          color: "#1F2937",
                        }}
                      >
                        <div
                          data-visits-tooltip-container
                          style={{ position: "relative", display: "inline-block" }}
                          onMouseEnter={() => {
                            setHoveredVisitsUserId(user._id);
                            setClickedVisitsUserId((prev) => (prev && prev !== user._id ? null : prev));
                          }}
                          onMouseLeave={() => setHoveredVisitsUserId(null)}
                        >
                          <div
                            role={(user?.appOpenTimestamps || []).length > 0 ? "button" : undefined}
                            tabIndex={(user?.appOpenTimestamps || []).length > 0 ? 0 : -1}
                            onClick={(e) => {
                              e.stopPropagation();
                              const hasVisits = (user?.appOpenTimestamps || []).length > 0;
                              if (hasVisits) {
                                setClickedVisitsUserId((prev) => (prev === user._id ? null : user._id));
                              }
                            }}
                            onKeyDown={(e) => {
                              if ((e.key === "Enter" || e.key === " ") && (user?.appOpenTimestamps || []).length > 0) {
                                e.preventDefault();
                                setClickedVisitsUserId((prev) => (prev === user._id ? null : user._id));
                              }
                            }}
                            title={(user?.appOpenTimestamps || []).length > 0 ? "Click or hover to view visit history" : undefined}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              padding: "6px 12px",
                              borderRadius: "8px",
                              background: "linear-gradient(135deg, rgba(79, 172, 254, 0.1) 0%, rgba(0, 242, 254, 0.1) 100%)",
                              border: "1px solid rgba(79, 172, 254, 0.2)",
                              cursor: (user?.appOpenTimestamps || []).length > 0 ? "pointer" : "default",
                              transition: "opacity 0.2s ease, transform 0.2s ease",
                            }}
                          >
                            <Icon
                              icon="mdi:cellphone"
                              style={{ fontSize: "16px", color: "#4FACFE" }}
                            />
                            <span className="fw-bold" style={{ color: "#0C4A6E" }}>
                              {(user?.appOpenTimestamps || []).length}
                            </span>
                          </div>
                          {(hoveredVisitsUserId === user._id || clickedVisitsUserId === user._id) &&
                           (user?.appOpenTimestamps || []).length > 0 && (
                            <div
                              style={{
                                position: "absolute",
                                bottom: "100%",
                                left: "50%",
                                transform: "translateX(-50%)",
                                marginBottom: "8px",
                                zIndex: 1050,
                                minWidth: "220px",
                                maxWidth: "280px",
                                maxHeight: "240px",
                                overflowY: "auto",
                                padding: "10px 12px",
                                background: "#fff",
                                borderRadius: "8px",
                                boxShadow: "0 4px 16px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.08)",
                                border: "1px solid #E5E7EB",
                                fontSize: "13px",
                                color: "#374151",
                                lineHeight: 1.5,
                              }}
                            >
                              <div
                                style={{
                                  fontWeight: "600",
                                  marginBottom: "8px",
                                  paddingBottom: "6px",
                                  borderBottom: "1px solid #E5E7EB",
                                  color: "#1F2937",
                                  fontSize: "12px",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.5px",
                                }}
                              >
                                Visit history (IST)
                              </div>
                              {[...(user?.appOpenTimestamps || [])]
                                .reverse()
                                .map((ts, i) => (
                                  <div
                                    key={i}
                                    style={{
                                      padding: "4px 0",
                                      whiteSpace: "nowrap",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                    }}
                                  >
                                    {formatTimestampToIST(ts)}
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="text-center" style={{ padding: "16px 20px" }}>
                        <button
                          type="button"
                          onClick={() => handleUserStatus(user)}
                          className="btn btn-sm px-3 py-2"
                          style={{
                            borderRadius: "8px",
                            fontSize: "12px",
                            fontWeight: "600",
                            border: "none",
                            transition: "all 0.2s ease",
                            ...(user.isBlock
                              ? {
                                  background: "linear-gradient(135deg, #EF4444 0%, #DC2626 100%)",
                                  color: "#fff",
                                  boxShadow: "0 2px 8px rgba(239, 68, 68, 0.3)",
                                }
                              : {
                                  background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                                  color: "#fff",
                                  boxShadow: "0 2px 8px rgba(16, 185, 129, 0.3)",
                                }),
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = "translateY(-2px)";
                            e.currentTarget.style.boxShadow = user.isBlock
                              ? "0 4px 12px rgba(239, 68, 68, 0.4)"
                              : "0 4px 12px rgba(16, 185, 129, 0.4)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = "translateY(0)";
                            e.currentTarget.style.boxShadow = user.isBlock
                              ? "0 2px 8px rgba(239, 68, 68, 0.3)"
                              : "0 2px 8px rgba(16, 185, 129, 0.3)";
                          }}
                        >
                          {user.isBlock ? "Unblock" : "Block"}
                        </button>
                      </td>
                      <td className="text-center" style={{ padding: "16px 20px" }}>
                        <Link
                          href={`/user-details/${user?._id}?returnTo=${encodeURIComponent(
                            `/users-list${searchParams.toString() ? `?${searchParams.toString()}` : ""}`
                          )}`}
                          className="d-inline-flex align-items-center justify-content-center"
                          style={{
                            width: "36px",
                            height: "36px",
                            borderRadius: "8px",
                            background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                            color: "#fff",
                            textDecoration: "none",
                            transition: "all 0.2s ease",
                            boxShadow: "0 2px 8px rgba(72, 127, 255, 0.3)",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                            e.currentTarget.style.boxShadow = "0 4px 12px rgba(72, 127, 255, 0.4)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = "translateY(0) scale(1)";
                            e.currentTarget.style.boxShadow = "0 2px 8px rgba(72, 127, 255, 0.3)";
                          }}
                          title="View Details"
                        >
                          <Icon icon="majesticons:eye-line" style={{ fontSize: "18px" }} />
                        </Link>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {!isLoading && userList.length > 0 && (
            <div
              className="card-footer border-top bg-base py-16 px-24"
              style={{
                background: "#FAFBFC",
                borderTop: "1px solid #E5E7EB",
              }}
            >
              <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
                <div className="text-muted" style={{ fontSize: "14px" }}>
                  Showing{" "}
                  <strong>
                    {(currentPage - 1) * pageSize + 1}
                  </strong>{" "}
                  to{" "}
                  <strong>
                    {Math.min(currentPage * pageSize, totalCount)}
                  </strong>{" "}
                  of <strong>{totalCount.toLocaleString()}</strong> users
                </div>
                <div className="d-flex align-items-center gap-3">
                  <div className="d-flex align-items-center gap-2">
                    <label htmlFor="pageSize" className="text-muted mb-0" style={{ fontSize: "14px" }}>
                      Show:
                    </label>
                    <select
                      id="pageSize"
                      className="form-select form-select-sm"
                      style={{ width: "80px", borderRadius: "6px" }}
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
          )}
        </div>
      </div>

      {/* Edit Credit Points Modal */}
      <EditCreditPointsModel
        open={editCreditPointsModal.open}
        setOpen={(open) => {
          setEditCreditPointsModal((prev) => ({ ...prev, open }));
        }}
        creditPoints={editCreditPointsModal.creditPoints}
        userId={editCreditPointsModal.userId}
        userName={editCreditPointsModal.userName}
        fetchData={mutate}
      />
    </>
  );
};

export default UsersListLayer;
