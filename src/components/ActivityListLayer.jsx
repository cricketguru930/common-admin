"use client";

import { Icon } from "@iconify/react/dist/iconify.js";
import moment from "moment";
import { useMemo, useState, useEffect, useRef } from "react";
import Link from "next/link";
import useActivityList from "@/hook/useActivityList";
import { deleteMultipleActivities } from "@/services/activityApi";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import { useApp } from "@/context/AppContext";
import { ACTIVITY_TYPE_OPTIONS, getAllowedActivityTypesForApp } from "@/lib/activityTypes";

const ALL_ACTIVITY_TYPES = [
  { value: "", label: "All types", icon: "mdi:format-list-bulleted" },
  ...ACTIVITY_TYPE_OPTIONS.map((o) => ({
    value: o.key,
    label: o.label,
    icon: o.icon,
  })),
];

const DAY_FILTERS = [
  { value: "", label: "All time" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7", label: "Last 7 days" },
  { value: "last30", label: "Last 30 days" },
];

const getTypeConfig = (type) =>
  ALL_ACTIVITY_TYPES.find((t) => t.value === type) || {
    value: type,
    label: type,
    icon: "mdi:circle-small",
  };

const getTypeColor = (type) => {
  const map = {
    userLogin: { bg: "rgba(59, 130, 246, 0.1)", icon: "#3B82F6" },
    userRegister: { bg: "rgba(16, 185, 129, 0.1)", icon: "#10B981" },
    imageCreated: { bg: "rgba(168, 85, 247, 0.1)", icon: "#A855F7" },
    promptImageCreated: { bg: "rgba(124, 58, 237, 0.12)", icon: "#7C3AED" },
    promptCreated: { bg: "rgba(99, 102, 241, 0.12)", icon: "#6366F1" },
    videoCreated: { bg: "rgba(14, 165, 233, 0.12)", icon: "#0EA5E9" },
    planPurchased: { bg: "rgba(245, 158, 11, 0.1)", icon: "#F59E0B" },
    planRenewed: { bg: "rgba(236, 72, 153, 0.1)", icon: "#EC4899" },
    earnCredit: { bg: "rgba(20, 184, 166, 0.12)", icon: "#14B8A6" },
    levelComplete: { bg: "rgba(234, 179, 8, 0.14)", icon: "#CA8A04" },
    reward: { bg: "rgba(244, 63, 94, 0.12)", icon: "#F43F5E" },
  };
  return map[type] || { bg: "rgba(107, 114, 128, 0.1)", icon: "#6B7280" };
};

const getLocation = (a) =>
  a?.user?.deviceInfo?.location || a?.user?.deviceInfo?.city || null;

const ActivityListLayer = () => {
  const { appsReady, selectedApp } = useApp();
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [deleteMode, setDeleteMode] = useState(false);
  const [selectedActivities, setSelectedActivities] = useState(new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteButtonVisible, setDeleteButtonVisible] = useState(false);
  const [iconClickCount, setIconClickCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [showUniqueUsers, setShowUniqueUsers] = useState(false);
  const [selectedUserKey, setSelectedUserKey] = useState(null);
  const iconClickResetRef = useRef(null);

  const activityTypeOptions = useMemo(() => {
    const allowed = new Set(getAllowedActivityTypesForApp(selectedApp));
    return ALL_ACTIVITY_TYPES.filter((t) => !t.value || allowed.has(t.value));
  }, [selectedApp]);

  useEffect(() => {
    if (typeFilter && !activityTypeOptions.some((t) => t.value === typeFilter)) {
      setTypeFilter("");
      setCurrentPage(1);
    }
  }, [activityTypeOptions, typeFilter]);

  const createdByFromKey = useMemo(() => {
    if (!selectedUserKey || !String(selectedUserKey).startsWith("id:")) return "";
    return String(selectedUserKey).slice(3);
  }, [selectedUserKey]);

  const listMode = showUniqueUsers && !selectedUserKey ? "unique" : "list";

  const { data, error, isLoading, mutate } = useActivityList({
    mode: listMode,
    page: currentPage,
    limit: pageSize,
    typeFilter,
    statusFilter,
    dayFilter,
    createdBy: listMode === "list" ? createdByFromKey : "",
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await mutate();
      toast.success("Activities refreshed");
    } catch (e) {
      toast.error("Failed to refresh");
    } finally {
      setRefreshing(false);
    }
  };

  const handleActivityIconClick = () => {
    if (iconClickResetRef.current) {
      clearTimeout(iconClickResetRef.current);
      iconClickResetRef.current = null;
    }
    setIconClickCount((prev) => {
      const next = prev + 1;
      if (next >= 4) {
        setDeleteButtonVisible(true);
        return 0;
      }
      iconClickResetRef.current = setTimeout(() => setIconClickCount(0), 1500);
      return next;
    });
  };

  useEffect(() => {
    if (error) toast.error("Failed to load activities");
  }, [error]);

  useEffect(() => {
    return () => {
      if (iconClickResetRef.current) clearTimeout(iconClickResetRef.current);
    };
  }, []);

  const serverState = data?.state;
  const totalFromServer = serverState?.total ?? 0;
  const paginated = data?.activities ?? [];
  const uniqueUsersFromApi = data?.uniqueUsers ?? [];
  const uniqueUsersTodayCount = data?.uniqueUsersToday ?? 0;

  const uniqueUsers = useMemo(() => {
    return uniqueUsersFromApi.map((u) => ({
      ...u,
      lastAt: u.lastAt ? moment(u.lastAt) : moment(0),
    }));
  }, [uniqueUsersFromApi]);

  const isUniqueUserMode = showUniqueUsers && !selectedUserKey;
  const headerCount = totalFromServer;
  const selectedUniqueUser = useMemo(
    () => uniqueUsers.find((u) => u.key === selectedUserKey) || null,
    [uniqueUsers, selectedUserKey]
  );

  const statusOptions = data?.statusValues ?? [];

  const totalFiltered = totalFromServer;
  const totalPages = serverState?.page_limit ?? 1;
  const start = (currentPage - 1) * pageSize;

  const hasActiveFilters = typeFilter || statusFilter || dayFilter || selectedUserKey;

  const clearFilters = () => {
    setTypeFilter("");
    setStatusFilter("");
    setDayFilter("");
    setSelectedUserKey(null);
    setCurrentPage(1);
  };

  const toggleDeleteMode = () => {
    if (deleteMode) setSelectedActivities(new Set());
    setDeleteMode(!deleteMode);
  };

  const toggleActivitySelection = (activityId) => {
    setSelectedActivities((prev) => {
      const next = new Set(prev);
      if (next.has(activityId)) next.delete(activityId);
      else next.add(activityId);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedActivities.size === paginated.length && paginated.length > 0) {
      setSelectedActivities(new Set());
    } else {
      setSelectedActivities(new Set(paginated.map((a) => a._id)));
    }
  };

  const handleDelete = async () => {
    if (selectedActivities.size === 0) {
      toast.error("Please select at least one activity to delete");
      return;
    }
    const { value } = await Swal.fire({
      icon: "warning",
      title: "Delete Activities?",
      html: `Are you sure you want to delete <strong>${selectedActivities.size}</strong> activity(ies)?<br/><span class="text-muted small">This action cannot be undone.</span>`,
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
      await deleteMultipleActivities({ activityIds: Array.from(selectedActivities) });
      toast.success(`Successfully deleted ${selectedActivities.size} activity(ies)`);
      setSelectedActivities(new Set());
      setDeleteMode(false);
      mutate();
    } catch (err) {
      console.error("Error deleting activities:", err);
      toast.error(err?.response?.data?.message || "Failed to delete activities");
    } finally {
      setDeleting(false);
    }
  };

  const showTableLoading = !appsReady || isLoading;

  return (
    <>
      {/* ─── Header ─── */}
      <div
        className="card radius-12 border-0 shadow-sm mb-4 overflow-hidden"
        style={{
          background: "linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)",
          border: "1px solid #e2e8f0",
        }}
      >
        <div className="card-body px-24 py-20">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-4 mb-4">
            <div className="d-flex align-items-center gap-3">
              <div
                role="button"
                tabIndex={0}
                onClick={handleActivityIconClick}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleActivityIconClick(); } }}
                className="d-flex align-items-center justify-content-center"
                style={{
                  width: "52px",
                  height: "52px",
                  borderRadius: "14px",
                  background: "linear-gradient(145deg, #6366f1 0%, #8b5cf6 100%)",
                  boxShadow: "0 4px 14px rgba(99, 102, 241, 0.35)",
                  cursor: "pointer",
                  transition: "transform 0.2s ease, box-shadow 0.2s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "scale(1.05)";
                  e.currentTarget.style.boxShadow = "0 6px 18px rgba(99, 102, 241, 0.45)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "scale(1)";
                  e.currentTarget.style.boxShadow = "0 4px 14px rgba(99, 102, 241, 0.35)";
                }}
              >
                <Icon icon="solar:history-outline" style={{ fontSize: "26px", color: "#fff" }} />
              </div>
              <div>
                <h5 className="mb-1 fw-bold" style={{ color: "#0f172a", fontSize: "1.25rem" }}>
                  Activity
                </h5>
                <p className="mb-0" style={{ fontSize: "0.8125rem", color: "#64748b" }}>
                  Logins, registrations, images & plan events
                </p>
              </div>
            </div>
            <div className="d-flex align-items-center gap-3">
              <div
                className="d-flex align-items-center gap-2 px-4 py-2"
                style={{
                  background: "#fff",
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                }}
              >
                <Icon icon="mdi:counter" style={{ fontSize: "20px", color: "#6366f1" }} />
                <span className="fw-bold" style={{ color: "#334155", fontSize: "1rem" }}>
                  {headerCount.toLocaleString()}
                </span>
                <span style={{ fontSize: "0.8125rem", color: "#94a3b8" }}>
                  {isUniqueUserMode ? "users" : "activities"}
                </span>
              </div>
              <div
                className="d-flex align-items-center gap-2 px-4 py-2"
                style={{
                  background: "#fff",
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                }}
                title="How many unique users today"
              >
                <Icon icon="mdi:account-group-outline" style={{ fontSize: "20px", color: "#10b981" }} />
                <span className="fw-bold" style={{ color: "#334155", fontSize: "1rem" }}>
                  {uniqueUsersTodayCount.toLocaleString()}
                </span>
                <span style={{ fontSize: "0.8125rem", color: "#94a3b8" }}>
                  unique today
                </span>
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing || isLoading}
                className="btn btn-light d-flex align-items-center gap-2"
                style={{
                  borderRadius: "12px",
                  padding: "10px 16px",
                  fontSize: "0.9375rem",
                  fontWeight: 600,
                  border: "1px solid #e2e8f0",
                  color: "#6366f1",
                }}
                title="Refresh list"
              >
                {refreshing || isLoading ? (
                  <div className="spinner-border spinner-border-sm" style={{ width: "18px", height: "18px", color: "#6366f1" }} />
                ) : (
                  <Icon icon="mdi:refresh" style={{ fontSize: "20px" }} />
                )}
                Refresh
              </button>
              {deleteButtonVisible && (
                deleteMode ? (
                  <>
                    <button
                      type="button"
                      onClick={toggleDeleteMode}
                      className="btn btn-light d-flex align-items-center gap-2"
                      style={{
                        borderRadius: "12px",
                        padding: "10px 20px",
                        fontSize: "0.9375rem",
                        fontWeight: 600,
                        border: "1px solid #e2e8f0",
                      }}
                      disabled={deleting}
                    >
                      <Icon icon="mdi:close" style={{ fontSize: "20px" }} />
                      Cancel
                    </button>
                    {selectedActivities.size > 0 && (
                      <button
                        type="button"
                        onClick={handleDelete}
                        className="btn btn-danger d-flex align-items-center gap-2"
                        style={{
                          borderRadius: "12px",
                          padding: "10px 20px",
                          fontSize: "0.9375rem",
                          fontWeight: 600,
                          background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                          border: "none",
                          boxShadow: "0 4px 14px rgba(239, 68, 68, 0.35)",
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
                            <Icon icon="mdi:delete" style={{ fontSize: "20px" }} />
                            Delete ({selectedActivities.size})
                          </>
                        )}
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={toggleDeleteMode}
                    className="btn btn-outline-danger d-flex align-items-center gap-2"
                    disabled={totalFiltered === 0 || isLoading}
                    style={{
                      borderRadius: "12px",
                      padding: "10px 20px",
                      fontSize: "0.9375rem",
                      fontWeight: 600,
                      border: "2px solid #ef4444",
                      color: totalFiltered === 0 || isLoading ? "#9CA3AF" : "#ef4444",
                      cursor: totalFiltered === 0 || isLoading ? "not-allowed" : "pointer",
                      opacity: totalFiltered === 0 || isLoading ? 0.5 : 1,
                    }}
                  >
                    <Icon icon="mdi:delete-outline" style={{ fontSize: "20px" }} />
                    Delete
                  </button>
                )
              )}
            </div>
          </div>

          {/* Filters: Type, Status, Day (Today / Yesterday / Last 7 / Last 30 / All) */}
          <div className="d-flex flex-wrap align-items-center gap-3">
            <select
              className="form-select"
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value); setCurrentPage(1); }}
              style={{
                width: "auto",
                minWidth: "160px",
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                height: "42px",
                fontSize: "0.875rem",
                color: "#334155",
              }}
            >
              {activityTypeOptions.map((t) => (
                <option key={t.value || "all"} value={t.value}>{t.label}</option>
              ))}
            </select>

            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              style={{
                width: "auto",
                minWidth: "140px",
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                height: "42px",
                fontSize: "0.875rem",
                color: "#334155",
              }}
            >
              <option value="">All status</option>
              {statusOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <div
              className="d-flex flex-wrap gap-2"
              style={{ marginLeft: "4px" }}
            >
              {DAY_FILTERS.map((d) => (
                <button
                  key={d.value || "all"}
                  type="button"
                  onClick={() => { setDayFilter(d.value); setCurrentPage(1); }}
                  style={{
                    padding: "8px 14px",
                    borderRadius: "10px",
                    border: dayFilter === d.value ? "2px solid #6366f1" : "1px solid #e2e8f0",
                    background: dayFilter === d.value ? "rgba(99, 102, 241, 0.08)" : "#fff",
                    color: dayFilter === d.value ? "#6366f1" : "#64748b",
                    fontSize: "0.8125rem",
                    fontWeight: dayFilter === d.value ? 600 : 500,
                    transition: "all 0.2s ease",
                  }}
                >
                  {d.label}
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-link text-decoration-none p-0 ms-2"
                onClick={clearFilters}
                style={{ fontSize: "0.8125rem", color: "#94a3b8" }}
              >
                Clear filters
              </button>
            )}

            <div
              className="d-flex align-items-center gap-2 ms-auto"
              style={{
                background: "#fff",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "8px 12px",
              }}
            >
              <label htmlFor="uniqueUsersToggle" className="mb-0 fw-medium" style={{ fontSize: "0.8125rem", color: "#475569", cursor: "pointer" }}>
                Unique users
              </label>
              <div className="form-switch m-0">
                <input
                  id="uniqueUsersToggle"
                  className="form-check-input"
                  type="checkbox"
                  role="switch"
                  checked={showUniqueUsers}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setShowUniqueUsers(checked);
                    if (!checked) setSelectedUserKey(null);
                    setCurrentPage(1);
                  }}
                  style={{ cursor: "pointer" }}
                />
              </div>
            </div>
          </div>

          {showUniqueUsers && selectedUserKey && (
            <div className="mt-3 d-flex align-items-center gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-sm btn-light d-inline-flex align-items-center gap-2"
                onClick={() => {
                  setSelectedUserKey(null);
                  setCurrentPage(1);
                }}
                style={{ borderRadius: "10px", border: "1px solid #e2e8f0" }}
              >
                <Icon icon="mdi:arrow-left" />
                Back to unique users
              </button>
              {selectedUniqueUser && (
                <span
                  style={{
                    padding: "6px 10px",
                    borderRadius: "999px",
                    fontSize: "0.75rem",
                    color: "#6366f1",
                    background: "rgba(99, 102, 241, 0.08)",
                    border: "1px solid rgba(99, 102, 241, 0.2)",
                  }}
                >
                  {selectedUniqueUser.name}: {selectedUniqueUser.count} activities
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Delete mode: Select all bar */}
      {deleteMode && !isUniqueUserMode && paginated.length > 0 && (
        <div
          className="mb-4 p-3 rounded-3 d-flex align-items-center justify-content-between"
          style={{
            background: "linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.1) 100%)",
            border: "2px solid rgba(239, 68, 68, 0.2)",
          }}
        >
          <div className="d-flex align-items-center gap-3">
            <div className="form-check d-flex align-items-center gap-2">
              <input
                className="form-check-input"
                type="checkbox"
                id="selectAllActivities"
                checked={paginated.length > 0 && selectedActivities.size === paginated.length}
                onChange={handleSelectAll}
                style={{ width: "20px", height: "20px", cursor: "pointer", accentColor: "#ef4444" }}
              />
              <label className="form-check-label fw-bold mb-0" htmlFor="selectAllActivities" style={{ cursor: "pointer", fontSize: "0.9375rem", color: "#1F2937" }}>
                Select all on page
              </label>
            </div>
            <span className="fw-semibold" style={{ color: "#ef4444", fontSize: "0.9375rem" }}>
              {selectedActivities.size} selected
            </span>
          </div>
        </div>
      )}

      {/* ─── Activity list ─── */}
      <div
        className="card radius-12 border-0 shadow-sm overflow-hidden"
        style={{ border: "1px solid #e2e8f0" }}
      >
        <div className="card-body p-0">
          {showTableLoading ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "340px" }}>
              <div className="text-center">
                <div className="spinner-border" style={{ color: "#6366f1" }} role="status" />
                <p className="mt-3 mb-0" style={{ fontSize: "0.875rem", color: "#64748b" }}>Loading activities…</p>
              </div>
            </div>
          ) : error ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "340px" }}>
              <div className="text-center">
                <Icon icon="mdi:alert-circle-outline" style={{ fontSize: "48px", color: "#f43f5e" }} />
                <p className="mt-3 mb-2" style={{ color: "#334155" }}>Failed to load activities</p>
                <button className="btn btn-sm" style={{ background: "#6366f1", color: "#fff", borderRadius: "10px" }} onClick={() => mutate()}>
                  Retry
                </button>
              </div>
            </div>
          ) : isUniqueUserMode ? (
            uniqueUsers.length === 0 ? (
              <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "340px" }}>
                <div className="text-center">
                  <Icon icon="mdi:account-off-outline" style={{ fontSize: "48px", color: "#cbd5e1" }} />
                  <p className="mt-3 mb-0" style={{ color: "#64748b", fontSize: "0.9375rem" }}>No users found</p>
                </div>
              </div>
            ) : (
              <ul className="list-group list-group-flush">
                {uniqueUsers.map((u, idx) => (
                  <li
                    key={u.key}
                    className="list-group-item border-0"
                    style={{
                      padding: "16px 24px",
                      borderBottom: idx < uniqueUsers.length - 1 ? "1px solid #f1f5f9" : "none",
                      background: "#fff",
                      cursor: "pointer",
                    }}
                    onClick={() => {
                      setSelectedUserKey(u.key);
                      setCurrentPage(1);
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "#f8fafc"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "#fff"; }}
                  >
                    <div className="d-flex align-items-center justify-content-between gap-3">
                      <div className="min-w-0">
                        <div className="d-flex align-items-center gap-2">
                          <div className="fw-semibold text-truncate" style={{ color: "#0f172a", fontSize: "0.9375rem" }}>
                            {u.name}
                          </div>
                          <span
                            style={{
                              padding: "2px 8px",
                              borderRadius: "999px",
                              fontSize: "0.7rem",
                              color: "#6366f1",
                              background: "rgba(99, 102, 241, 0.08)",
                              border: "1px solid rgba(99, 102, 241, 0.2)",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {u.count}
                          </span>
                        </div>
                        {u.email && (
                          <div className="text-truncate" style={{ color: "#94a3b8", fontSize: "0.8125rem" }}>
                            {u.email}
                          </div>
                        )}
                        <div className="d-flex flex-wrap align-items-center gap-2 mt-1" style={{ fontSize: "0.75rem", color: "#64748b" }}>
                          {u.location && (
                            <span className="d-flex align-items-center gap-1">
                              <Icon icon="mdi:map-marker-outline" style={{ fontSize: "14px" }} />
                              {u.location}
                            </span>
                          )}
                          {(u.manufacturer || u.model) && (
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: "6px",
                                background: "#f8fafc",
                                color: "#475569",
                                fontSize: "0.72rem",
                                border: "1px solid #e2e8f0",
                              }}
                            >
                              {[u.manufacturer, u.model].filter(Boolean).join(" / ")}
                            </span>
                          )}
                          {u.packageName && (
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: "6px",
                                background: "#f1f5f9",
                                color: "#64748b",
                                fontSize: "0.72rem",
                              }}
                            >
                              {u.packageName}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:chevron-right" style={{ color: "#94a3b8", fontSize: "20px" }} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : paginated.length === 0 ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "340px" }}>
              <div className="text-center">
                <Icon icon="mdi:timeline-clock-outline" style={{ fontSize: "48px", color: "#cbd5e1" }} />
                <p className="mt-3 mb-0" style={{ color: "#64748b", fontSize: "0.9375rem" }}>No activities found</p>
              </div>
            </div>
          ) : (
            <ul className="list-group list-group-flush">
              {paginated.map((a, idx) => {
                const cfg = getTypeConfig(a.type);
                const colors = getTypeColor(a.type);
                const detail = a.typeDetail;
                const location = getLocation(a);
                const manufacturer = a?.user?.deviceInfo?.manufacturer || "";
                const model = a?.user?.deviceInfo?.model || "";
                const isSelected = selectedActivities.has(a._id);
                return (
                  <li
                    key={a._id || `${a.createdAt}-${idx}`}
                    className="list-group-item border-0"
                    style={{
                      padding: "18px 24px",
                      paddingLeft: deleteMode ? "18px" : "24px",
                      borderBottom: idx < paginated.length - 1 ? "1px solid #f1f5f9" : "none",
                      background: isSelected ? "rgba(239, 68, 68, 0.06)" : "#fff",
                      borderLeft: isSelected ? "3px solid #ef4444" : "none",
                      transition: "background 0.15s ease",
                    }}
                    onMouseEnter={(e) => { if (!deleteMode) e.currentTarget.style.background = "#f8fafc"; }}
                    onMouseLeave={(e) => { if (!deleteMode) e.currentTarget.style.background = "#fff"; }}
                  >
                    <div className="d-flex gap-4 align-items-start">
                      {deleteMode && (
                        <div
                          className="d-flex align-items-center justify-content-center flex-shrink-0"
                          style={{ width: "28px" }}
                          onClick={(e) => { e.stopPropagation(); toggleActivitySelection(a._id); }}
                        >
                          <input
                            type="checkbox"
                            className="form-check-input"
                            checked={isSelected}
                            onChange={() => toggleActivitySelection(a._id)}
                            onClick={(e) => e.stopPropagation()}
                            style={{ width: "20px", height: "20px", cursor: "pointer", accentColor: "#ef4444" }}
                          />
                        </div>
                      )}
                      <div
                        style={{
                          width: "44px",
                          height: "44px",
                          borderRadius: "12px",
                          background: colors.bg,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <Icon icon={cfg.icon} style={{ fontSize: "22px", color: colors.icon }} />
                      </div>
                      <div className="flex-grow-1 min-w-0">
                        <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                          <span className="fw-semibold" style={{ color: "#0f172a", fontSize: "0.9375rem" }}>
                            {cfg.label}
                          </span>
                          {(a.createdBy || a.user) ? (
                            <>
                              <span style={{ color: "#cbd5e1", fontSize: "0.75rem" }}>•</span>
                              {a.createdBy ? (
                                <Link
                                  href={`/user-details/${a.createdBy}`}
                                  className="text-decoration-none fw-medium"
                                  style={{ color: "#6366f1", fontSize: "0.875rem" }}
                                >
                                  {a.user?.name?.trim() || "User"}
                                </Link>
                              ) : (
                                <span style={{ fontSize: "0.875rem", color: "#475569" }}>
                                  {a.user?.name?.trim() || "User"}
                                </span>
                              )}
                            </>
                          ) : null}
                        </div>

                        <div className="d-flex flex-wrap align-items-center gap-3 mt-2" style={{ fontSize: "0.8125rem", color: "#64748b" }}>
                          <span className="d-flex align-items-center gap-1">
                            <Icon icon="mdi:clock-outline" style={{ fontSize: "14px" }} />
                            {moment(a.createdAt).format("DD MMM YYYY, hh:mm A")}
                          </span>
                          {location && (
                            <span className="d-flex align-items-center gap-1">
                              <Icon icon="mdi:map-marker-outline" style={{ fontSize: "14px", color: "#10b981" }} />
                              <span style={{ color: "#475569" }}>{location}</span>
                            </span>
                          )}
                          {(manufacturer || model) && (
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: "6px",
                                background: "#f8fafc",
                                color: "#475569",
                                fontSize: "0.75rem",
                                border: "1px solid #e2e8f0",
                              }}
                            >
                              {[manufacturer, model].filter(Boolean).join(" / ")}
                            </span>
                          )}
                          {(a.packageName || a.user?.packageName) && (
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: "6px",
                                background: "#f1f5f9",
                                color: "#64748b",
                                fontSize: "0.75rem",
                              }}
                            >
                              {a.packageName || a.user?.packageName}
                            </span>
                          )}
                          {a.status && (
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: "6px",
                                background:
                                  a.status === "completed" || a.status === "success"
                                    ? "rgba(16, 185, 129, 0.12)"
                                    : a.status === "replay"
                                      ? "rgba(100, 116, 139, 0.12)"
                                      : "rgba(245, 158, 11, 0.12)",
                                color:
                                  a.status === "completed" || a.status === "success"
                                    ? "#059669"
                                    : a.status === "replay"
                                      ? "#475569"
                                      : "#b45309",
                                fontSize: "0.75rem",
                                fontWeight: 500,
                              }}
                            >
                              {a.status}
                            </span>
                          )}
                        </div>

                        {((detail && a.type !== "promptImageCreated") || a.type === "earnCredit" || a.type === "promptCreated" || a.type === "levelComplete" || a.type === "reward") && (
                          <div
                            className="mt-3 px-3 py-2"
                            style={{
                              background: "#f8fafc",
                              borderRadius: "10px",
                              border: "1px solid #e2e8f0",
                              fontSize: "0.8125rem",
                              color: "#475569",
                            }}
                          >
                            {(a.type === "planPurchased" || a.type === "planRenewed") && (
                              <span>
                                {detail.planType && <strong>Plan: </strong>}{detail.planType}
                                {detail.price != null && ` · $${Number(detail.price).toFixed(2)}`}
                                {detail.creditPoints != null && ` · ${detail.creditPoints} credits`}
                                {detail.transactionId && ` · ${detail.transactionId}`}
                              </span>
                            )}
                            {(a.type === "imageCreated" || a.type === "videoCreated") && (
                              <span>
                                {detail.taskId && `Task: ${detail.taskId}`}
                                {detail.usedCreditPoints != null && ` · ${detail.usedCreditPoints} credits`}
                                {detail.status && ` · ${detail.status}`}
                                {detail.type && ` · ${detail.type}`}
                                {detail.prompt && ` · Prompt: ${String(detail.prompt).slice(0, 120)}${String(detail.prompt).length > 120 ? "…" : ""}`}
                              </span>
                            )}
                            {a.type === "promptCreated" && (
                              <span>User created or selected a prompt</span>
                            )}
                            {a.type === "earnCredit" && (
                              <span>
                                <strong>+{detail?.creditEarnedAmount ?? a.creditEarnedAmount ?? "—"}</strong> credits earned
                              </span>
                            )}
                            {a.type === "levelComplete" && (
                              <span>
                                <strong>Level {detail?.levelNumber ?? a.levelNumber ?? "—"}</strong>
                                {(a.status === "replay" || detail?.status === "replay")
                                  ? " · replay (level not updated)"
                                  : " completed"}
                              </span>
                            )}
                            {a.type === "reward" && (
                              <span>
                                Reward type: <strong>{detail?.rewardType ?? a.rewardType ?? "—"}</strong>
                              </span>
                            )}
                          </div>
                        )}
                        {a.errorMessage && (
                          <div className="mt-2 small" style={{ color: "#f43f5e" }}>{a.errorMessage}</div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Pagination (server-backed — list & unique users) */}
          {!showTableLoading &&
            !error &&
            ((!isUniqueUserMode && paginated.length > 0) || (isUniqueUserMode && uniqueUsers.length > 0)) && (
            <div
              className="d-flex flex-wrap align-items-center justify-content-between gap-3 px-24 py-16"
              style={{ background: "#f8fafc", borderTop: "1px solid #e2e8f0" }}
            >
              <span style={{ fontSize: "0.8125rem", color: "#64748b" }}>
                Showing <strong style={{ color: "#334155" }}>{start + 1}</strong>–<strong style={{ color: "#334155" }}>{Math.min(start + pageSize, totalFiltered)}</strong> of{" "}
                <strong style={{ color: "#334155" }}>{totalFiltered.toLocaleString()}</strong>
              </span>
              <div className="d-flex align-items-center gap-3">
                <div className="d-flex align-items-center gap-2">
                  <span style={{ fontSize: "0.8125rem", color: "#64748b" }}>Show</span>
                  <select
                    className="form-select form-select-sm"
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                    style={{ width: "72px", borderRadius: "8px", border: "1px solid #e2e8f0" }}
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
                <div className="d-flex align-items-center gap-1">
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      color: currentPage <= 1 ? "#cbd5e1" : "#64748b",
                    }}
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <Icon icon="mdi:chevron-left" />
                  </button>
                  <span className="px-3" style={{ fontSize: "0.8125rem", color: "#475569" }}>
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      color: currentPage >= totalPages ? "#cbd5e1" : "#64748b",
                    }}
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <Icon icon="mdi:chevron-right" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default ActivityListLayer;
