"use client";

import { useMemo, useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Icon } from "@iconify/react/dist/iconify.js";
import toast from "react-hot-toast";
import moment from "moment";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { useApp } from "@/context/AppContext";
import { getAppReviews } from "@/services/appReviewApi";
import Pagination from "./common/Pagination";
import AppReviewUpdateModal from "./model/AppReviewUpdateModal";

function formatIST(isoOrDate) {
  if (isoOrDate == null || isoOrDate === "") return "—";
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return "—";
  }
}

function formatISTDateOnly(isoOrDate) {
  if (isoOrDate == null || isoOrDate === "") return "—";
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(d);
  } catch {
    return "—";
  }
}

function formatISTTimeOnly(isoOrDate) {
  if (isoOrDate == null || isoOrDate === "") return "—";
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return "—";
  }
}

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

/** Match `UsersListLayer` modern table styling */
const REVIEW_TABLE_HEADER_ROW = {
  background: "linear-gradient(135deg, rgba(72, 127, 255, 0.08) 0%, rgba(108, 92, 231, 0.08) 100%)",
};

const REVIEW_TH = {
  padding: "16px 20px",
  fontSize: "13px",
  fontWeight: "600",
  color: "#374151",
  textTransform: "uppercase",
  letterSpacing: "0.5px",
  borderBottom: "2px solid #E5E7EB",
  whiteSpace: "nowrap",
};

const REVIEW_TD = {
  padding: "16px 20px",
  fontSize: "14px",
  color: "#1F2937",
};

function statusMeta(status) {
  switch (status) {
    case "approved":
      return { label: "Approved", className: "bg-success-focus text-success-main" };
    case "rejected":
      return { label: "Rejected", className: "bg-danger-focus text-danger-main" };
    default:
      return { label: "Pending", className: "bg-warning-focus text-warning-main" };
  }
}

function truncate(str, len = 36) {
  if (!str || typeof str !== "string") return "—";
  return str.length <= len ? str : `${str.slice(0, len)}…`;
}

function userLocation(userDoc) {
  if (!userDoc || typeof userDoc !== "object") return null;
  return userDoc.deviceInfo?.location ?? userDoc.location ?? null;
}

export default function AppReviewListLayer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { selectedApp, appsReady } = useApp();
  const packageName = selectedApp?.packageName?.trim?.() || "";
  const appLabel = selectedApp?.name?.trim?.() || packageName || "App";

  const [page, setPage] = useState(() => {
    const p = parseInt(searchParams.get("page") || "", 10);
    return Number.isFinite(p) && p >= 1 ? p : 1;
  });
  const [pageSize, setPageSize] = useState(() => {
    const n = parseInt(searchParams.get("pageSize") || "", 10);
    return PAGE_SIZE_OPTIONS.includes(n) ? n : DEFAULT_PAGE_SIZE;
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [activeReview, setActiveReview] = useState(null);

  const [dateFilter, setDateFilter] = useState(null);
  const [customDateRange, setCustomDateRange] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);
  const [showDateRangePicker, setShowDateRangePicker] = useState(false);
  // Default to "pending" so the moderation queue is what loads first.
  const [statusFilter, setStatusFilter] = useState("pending");

  const dateParams = useMemo(() => {
    if (dateFilter === "dateRange" && dateRange?.startDate && dateRange?.endDate) {
      return {
        startDate: moment(dateRange.startDate).format("YYYY-MM-DD"),
        endDate: moment(dateRange.endDate).format("YYYY-MM-DD"),
      };
    }
    if (dateFilter === "today") {
      const today = moment().format("YYYY-MM-DD");
      return { startDate: today, endDate: today };
    }
    if (dateFilter === "yesterday") {
      const yesterday = moment().subtract(1, "day").format("YYYY-MM-DD");
      return { startDate: yesterday, endDate: yesterday };
    }
    if (dateFilter === "custom" && customDateRange && customDateRange > 0) {
      const endDate = moment().format("YYYY-MM-DD");
      const startDate = moment().subtract(customDateRange - 1, "days").format("YYYY-MM-DD");
      return { startDate, endDate };
    }
    return {};
  }, [dateFilter, dateRange, customDateRange]);

  const swrKey = useMemo(() => {
    if (!appsReady || !packageName) return null;
    return [
      "admin-app-reviews",
      packageName,
      page,
      pageSize,
      statusFilter,
      dateParams.startDate ?? "",
      dateParams.endDate ?? "",
    ];
  }, [appsReady, packageName, page, pageSize, statusFilter, dateParams.startDate, dateParams.endDate]);

  const fetcher = useCallback(async ([, pkg, p, limit, st, sd, ed]) => {
    const res = await getAppReviews({
      packageName: pkg,
      page: p,
      limit,
      status: st,
      ...(sd && ed ? { startDate: sd, endDate: ed } : {}),
    });
    return res;
  }, []);

  const hasActiveFilters =
    statusFilter !== "all" || Boolean(dateParams.startDate && dateParams.endDate);

  const clearFilters = () => {
    setStatusFilter("all");
    setDateFilter(null);
    setCustomDateRange(null);
    setDateRange(null);
    setShowCustomDatePicker(false);
    setShowDateRangePicker(false);
  };

  const { data, error, isLoading, isValidating, mutate } = useSWR(swrKey, fetcher, {
    revalidateOnFocus: true,
    keepPreviousData: true,
  });

  const items = data?.items ?? [];
  const total = typeof data?.total === "number" ? data.total : 0;

  const refreshing = Boolean(swrKey) && isValidating;
  const initialLoading = !appsReady || (Boolean(swrKey) && isLoading && !data);

  useEffect(() => {
    const params = new URLSearchParams();
    if (page > 1) params.set("page", page.toString());
    if (pageSize !== DEFAULT_PAGE_SIZE) params.set("pageSize", pageSize.toString());
    const queryString = params.toString();
    const currentQuery = searchParams.toString();
    if (queryString !== currentQuery) {
      const newUrl = queryString ? `/app-reviews?${queryString}` : "/app-reviews";
      router.replace(newUrl, { scroll: false });
    }
  }, [page, pageSize, router, searchParams]);

  useEffect(() => {
    setPage(1);
  }, [packageName, statusFilter, dateParams.startDate, dateParams.endDate]);

  useEffect(() => {
    if (!error) return;
    const msg =
      typeof error?.message === "string" && error.message.includes("timeout")
        ? "Request timed out — try Refresh"
        : error?.response?.data?.message || "Could not load reviews";
    toast.error(msg, { id: "app-reviews-fetch" });
  }, [error]);

  const openModal = (row) => {
    setActiveReview(row);
    setModalOpen(true);
  };

  const onModalClose = () => {
    setModalOpen(false);
    setActiveReview(null);
  };

  const showEmptyChooser = appsReady && !packageName;

  return (
    <>
      <div className="card radius-12 border-0 shadow mb-4 overflow-hidden app-reviews-hero-card">
        <div
          className="card-header border-0 px-24 px-sm-16 py-20 position-relative overflow-hidden"
          style={{
            background: "linear-gradient(125deg, #0b1020 0%, #151032 38%, #1a0f2e 72%, #0d1f2d 100%)",
          }}
        >
          {/* Ambient glow */}
          <div
            className="position-absolute rounded-circle pointer-events-none app-reviews-glow-1"
            style={{
              top: "-40%",
              right: "-8%",
              width: "min(320px, 55vw)",
              height: "min(320px, 55vw)",
              background: "radial-gradient(circle, rgba(34, 211, 238, 0.22) 0%, transparent 68%)",
              filter: "blur(2px)",
            }}
            aria-hidden
          />
          <div
            className="position-absolute rounded-circle pointer-events-none app-reviews-glow-2"
            style={{
              bottom: "-45%",
              left: "-12%",
              width: "min(340px, 58vw)",
              height: "min(340px, 58vw)",
              background: "radial-gradient(circle, rgba(232, 121, 249, 0.18) 0%, transparent 68%)",
              filter: "blur(2px)",
            }}
            aria-hidden
          />

          <div className="position-relative d-flex flex-wrap align-items-start justify-content-between gap-4">
            <div className="d-flex align-items-start gap-12">
              <div
                className="flex-shrink-0 d-flex align-items-center justify-content-center"
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 16,
                  background: "linear-gradient(145deg, #22d3ee 0%, #6366f1 42%, #e879f9 100%)",
                  boxShadow:
                    "0 10px 36px rgba(34, 211, 238, 0.35), 0 0 0 1px rgba(255,255,255,0.22) inset, 0 2px 12px rgba(0,0,0,0.3)",
                }}
              >
                <Icon icon="mdi:star-four-points-circle-outline" style={{ fontSize: 32, color: "#fff" }} />
              </div>
              <div className="min-w-0 pt-2">
                <p
                  className="mb-8 text-uppercase fw-bold"
                  style={{
                    fontSize: "0.68rem",
                    letterSpacing: "0.14em",
                    color: "rgba(165, 243, 252, 0.95)",
                  }}
                >
                  Moderation
                </p>
                <h5
                  className="mb-0 fw-bold lh-sm"
                  style={{
                    color: "#f8fafc",
                    fontSize: "clamp(1.2rem, 2.5vw, 1.45rem)",
                    letterSpacing: "-0.03em",
                    textShadow: "0 2px 24px rgba(34, 211, 238, 0.15)",
                  }}
                >
                  Rating &amp; store reviews
                </h5>
                {packageName ? (
                  <div
                    className="mt-10 d-inline-flex align-items-center gap-10 px-14 py-8 radius-12"
                    style={{
                      background: "rgba(255, 255, 255, 0.07)",
                      backdropFilter: "blur(12px)",
                      WebkitBackdropFilter: "blur(12px)",
                      border: "1px solid rgba(255, 255, 255, 0.14)",
                      boxShadow: "0 4px 24px rgba(0, 0, 0, 0.2)",
                    }}
                  >
                    <span
                      className="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                      style={{
                        width: 34,
                        height: 34,
                        background: "rgba(74, 222, 128, 0.18)",
                        border: "1px solid rgba(74, 222, 128, 0.35)",
                      }}
                    >
                      <Icon icon="mdi:android" style={{ fontSize: 20, color: "#86efac" }} />
                    </span>
                    <code
                      className="mb-0 fw-semibold text-break"
                      style={{
                        color: "#ddd6fe",
                        fontSize: "0.8125rem",
                      }}
                    >
                      {packageName}
                    </code>
                  </div>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              className="app-reviews-refresh-btn d-flex align-items-center gap-8 radius-10 fw-semibold border flex-shrink-0"
              onClick={() => mutate()}
              disabled={!swrKey || refreshing}
              style={{
                padding: "10px 18px",
                fontSize: "0.875rem",
                background: refreshing ? "rgba(255,255,255,0.06)" : "rgba(255, 255, 255, 0.11)",
                borderColor: "rgba(165, 243, 252, 0.35)",
                color: "#ecfeff",
                boxShadow: "0 4px 16px rgba(0, 0, 0, 0.15)",
                transition: "transform 0.15s ease, background 0.15s ease, box-shadow 0.15s ease",
              }}
            >
              {refreshing ? (
                <span className="spinner-border spinner-border-sm text-info" role="status" />
              ) : (
                <Icon icon="mdi:refresh" style={{ fontSize: 20, color: "#a5f3fc" }} />
              )}
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Table card — same layout pattern as `/users-list` */}
      <div className="card radius-12 border-0 shadow-sm mb-4">
        <div className="card-body p-0">
          {!showEmptyChooser && (
            <div className="px-24 py-20 border-bottom bg-white" style={{ borderColor: "#E5E7EB" }}>
              <div className="row g-3 align-items-end">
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
                      <option value="all">All dates (IST)</option>
                      <option value="today">Today</option>
                      <option value="yesterday">Yesterday</option>
                      <option value="custom">Last N days</option>
                      <option value="dateRange">Date range</option>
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

                {(showCustomDatePicker || dateFilter === "custom") && (
                  <div className="col-12 col-md-6 col-lg-2">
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
                        placeholder="Days"
                        min={1}
                        value={customDateRange || ""}
                        onChange={(e) => {
                          const days = e.target.value ? parseInt(e.target.value, 10) : null;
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
                          placeholderText="Start date"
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
                      <Icon icon="mdi:arrow-right" className="d-none d-md-inline" style={{ fontSize: "20px", color: "#9CA3AF" }} />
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
                          placeholderText="End date"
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

                <div className="col-12 col-md-6 col-lg-2">
                  <div className="position-relative">
                    <Icon
                      icon="mdi:filter-variant"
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
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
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
                      <option value="all">All statuses</option>
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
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

                {hasActiveFilters && (
                  <div className="col-12 col-md-6 col-lg-auto">
                    <button
                      type="button"
                      className="btn btn-outline-secondary w-100"
                      onClick={clearFilters}
                      style={{ borderRadius: "8px", fontSize: "13px", height: "40px" }}
                    >
                      <Icon icon="mdi:close" style={{ fontSize: "16px", marginRight: "4px" }} />
                      Clear filters
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {showEmptyChooser ? (
            <div className="d-flex align-items-center justify-content-center text-center px-24" style={{ minHeight: "400px" }}>
              <div>
                <Icon icon="mdi:application-cog-outline" style={{ fontSize: 56, color: "#9CA3AF" }} />
                <h6 className="fw-semibold mt-16 text-secondary-light">Select an app first</h6>
                <p className="text-muted mb-0 mt-8" style={{ fontSize: "14px", maxWidth: 360 }}>
                  Use the app dropdown in the top bar to pick a package, then reviews will load here.
                </p>
              </div>
            </div>
          ) : initialLoading ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "400px" }}>
              <div className="text-center">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-16 text-muted" style={{ fontSize: "14px" }}>
                  Loading submissions for <strong>{appLabel}</strong>…
                </p>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="d-flex align-items-center justify-content-center text-center px-24" style={{ minHeight: "400px" }}>
              <div>
                <Icon icon="mdi:clipboard-text-off-outline" style={{ fontSize: 56, color: "#9CA3AF" }} />
                <h6 className="fw-semibold mt-16 text-secondary-light">
                  {hasActiveFilters ? "No submissions match filters" : "No submissions yet"}
                </h6>
                <p className="text-muted mb-0 mt-8" style={{ fontSize: "14px", maxWidth: 420 }}>
                  {hasActiveFilters
                    ? "Try changing the date range or status filter, or clear filters to see all reviews."
                    : "Users haven't uploaded a review image for this app, or everything is archived."}
                </p>
                {hasActiveFilters ? (
                  <button type="button" className="btn btn-outline-primary mt-16" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="table-responsive">
              <table
                className="table table-hover mb-0 align-middle"
                style={{
                  borderCollapse: "separate",
                  borderSpacing: "0",
                }}
              >
                <thead>
                  <tr style={REVIEW_TABLE_HEADER_ROW}>
                    <th scope="col" style={{ ...REVIEW_TH, width: "88px" }}>
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:image-outline" style={{ fontSize: "16px" }} />
                        <span>Shot</span>
                      </div>
                    </th>
                    <th scope="col" style={REVIEW_TH}>
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:trophy-variant-outline" style={{ fontSize: "16px" }} />
                        <span>Status &amp; reward</span>
                      </div>
                    </th>
                    <th scope="col" style={REVIEW_TH}>
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:account-group-outline" style={{ fontSize: "16px" }} />
                        <span>Member</span>
                      </div>
                    </th>
                    <th scope="col" className="d-none d-sm-table-cell" style={REVIEW_TH}>
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:calendar-outline" style={{ fontSize: "16px" }} />
                        <span>Submitted date</span>
                      </div>
                    </th>
                    <th scope="col" className="d-none d-sm-table-cell" style={REVIEW_TH}>
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:clock-outline" style={{ fontSize: "16px" }} />
                        <span>Time (IST)</span>
                      </div>
                    </th>
                    <th scope="col" className="d-table-cell d-sm-none" style={REVIEW_TH}>
                      <div className="d-flex align-items-center gap-2">
                        <Icon icon="mdi:upload-clock-outline" style={{ fontSize: "16px" }} />
                        <span>Submitted</span>
                      </div>
                    </th>
                    <th scope="col" className="text-center" style={{ ...REVIEW_TH, minWidth: "100px" }}>
                      <Icon icon="mdi:pencil-box-multiple-outline" style={{ fontSize: "16px", marginRight: "6px" }} />
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row, index) => {
                    const u = row.userId;
                    const uid = typeof u === "object" && u?._id ? String(u._id) : null;
                    const meta = statusMeta(row.status);
                    const loc = userLocation(u);
                    const userJoinedIST = typeof u === "object" ? u.createdAt : null;
                    const stripeBg = index % 2 === 0 ? "#fff" : "#FAFBFC";
                    return (
                      <tr
                        key={row._id}
                        style={{
                          borderBottom: "1px solid #F3F4F6",
                          transition: "all 0.2s ease",
                          backgroundColor: stripeBg,
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = "#F9FAFB";
                          e.currentTarget.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.05)";
                          e.currentTarget.style.transform = "scale(1.005)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = stripeBg;
                          e.currentTarget.style.boxShadow = "none";
                          e.currentTarget.style.transform = "scale(1)";
                        }}
                      >
                        <td style={REVIEW_TD}>
                          <button
                            type="button"
                            className="p-0 border-0 bg-transparent rounded-8 overflow-hidden"
                            style={{
                              width: 56,
                              height: 56,
                              boxShadow: "0 2px 6px rgba(0, 0, 0, 0.06)",
                              border: "1px solid #E5E7EB",
                              cursor: "pointer",
                            }}
                            onClick={() => openModal(row)}
                            title="Preview submission"
                          >
                            {row.reviewImage ? (
                              <img
                                src={row.reviewImage}
                                alt=""
                                className="w-100 h-100 d-block"
                                style={{ objectFit: "cover" }}
                              />
                            ) : (
                              <div className="w-100 h-100 d-flex align-items-center justify-content-center bg-neutral-200 small text-muted">
                                —
                              </div>
                            )}
                          </button>
                        </td>
                        <td style={{ ...REVIEW_TD, fontWeight: "500" }}>
                          <div className="d-flex align-items-center gap-2 flex-wrap mb-8">
                            <span className={`badge ${meta.className} radius-8 px-10 py-4 fw-semibold d-inline-flex align-items-center gap-1`}>
                              <Icon
                                icon={
                                  row.status === "approved"
                                    ? "mdi:check-decagram"
                                    : row.status === "rejected"
                                      ? "mdi:close-circle-outline"
                                      : "mdi:timer-sand"
                                }
                              />
                              {meta.label}
                            </span>
                          </div>
                          <div className="d-flex align-items-center gap-6 flex-wrap mb-4">
                            <Icon icon="mdi:star-circle-outline" style={{ fontSize: "18px", color: "#9CA3AF" }} />
                            <span style={{ fontSize: "13px", color: "#6B7280" }}>
                              Credits on review:{" "}
                              <strong style={{ color: "#1F2937" }}>{row.creditPoints != null ? row.creditPoints : "—"}</strong>
                            </span>
                          </div>
                          {row.replyMessage ? (
                            <div
                              style={{
                                fontSize: "13px",
                                color: "#6B7280",
                                fontStyle: "italic",
                                maxWidth: 320,
                                lineHeight: 1.45,
                              }}
                            >
                              &ldquo;{truncate(row.replyMessage, 96)}&rdquo;
                            </div>
                          ) : null}
                        </td>
                        <td style={REVIEW_TD}>
                          <div className="d-flex align-items-start gap-12">
                            {uid ? (
                              <Link
                                href={`/user-details/${uid}?returnTo=/app-reviews`}
                                className="d-inline-flex align-items-center justify-content-center flex-shrink-0 text-decoration-none app-review-profile-link"
                                style={{
                                  width: "40px",
                                  height: "40px",
                                  borderRadius: "8px",
                                  background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                                  boxShadow: "0 2px 8px rgba(72, 127, 255, 0.3)",
                                  color: "#fff",
                                }}
                                title="Profile"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Icon icon="mdi:account-outline" style={{ fontSize: "22px" }} />
                              </Link>
                            ) : (
                              <span
                                className="d-inline-flex align-items-center justify-content-center flex-shrink-0 rounded-8 border"
                                style={{ width: 40, height: 40, background: "#F3F4F6", borderColor: "#E5E7EB" }}
                              >
                                <Icon icon="mdi:account-off-outline" style={{ fontSize: 20, color: "#9CA3AF" }} />
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="d-flex align-items-center gap-8 mb-8">
                                <Icon icon="mdi:map-marker" style={{ fontSize: "18px", color: "#10B981" }} />
                                <span className="text-truncate" style={{ maxWidth: "220px" }}>
                                  {loc?.trim?.() ? loc : "—"}
                                </span>
                              </div>
                              <div className="d-flex align-items-center gap-8">
                                <Icon icon="mdi:calendar-clock" style={{ fontSize: "18px", color: "#9CA3AF" }} />
                                <span style={{ fontWeight: "500", color: "#374151", fontSize: "13px" }}>{formatIST(userJoinedIST)}</span>
                                <span className="text-muted d-none d-lg-inline" style={{ fontSize: "12px" }}>
                                  Join (IST)
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="d-none d-sm-table-cell" style={REVIEW_TD}>
                          <div className="d-flex align-items-center gap-8">
                            <Icon icon="mdi:calendar-outline" style={{ fontSize: "18px", color: "#9CA3AF" }} />
                            <span style={{ fontWeight: "500", color: "#1F2937" }}>{formatISTDateOnly(row.createdAt)}</span>
                          </div>
                        </td>
                        <td className="d-none d-sm-table-cell" style={REVIEW_TD}>
                          <div className="d-flex align-items-center gap-8">
                            <Icon icon="mdi:clock-outline" style={{ fontSize: "18px", color: "#9CA3AF" }} />
                            <span style={{ fontWeight: "500", color: "#1F2937" }}>{formatISTTimeOnly(row.createdAt)}</span>
                          </div>
                        </td>
                        <td className="d-table-cell d-sm-none" style={REVIEW_TD}>
                          <div className="d-flex align-items-start gap-8">
                            <Icon icon="mdi:upload-clock-outline" style={{ fontSize: "18px", color: "#9CA3AF", marginTop: 2 }} />
                            <div>
                              <div style={{ fontWeight: "500", color: "#1F2937", fontSize: "13px" }}>
                                {formatISTDateOnly(row.createdAt)}
                              </div>
                              <div className="text-muted" style={{ fontSize: "12px" }}>
                                {formatISTTimeOnly(row.createdAt)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="text-center" style={REVIEW_TD}>
                          <button
                            type="button"
                            onClick={() => openModal(row)}
                            className="d-inline-flex align-items-center justify-content-center gap-8 border-0"
                            title="Moderate submission"
                            style={{
                              padding: "8px 14px",
                              borderRadius: "8px",
                              fontSize: "13px",
                              fontWeight: "600",
                              color: "#fff",
                              cursor: "pointer",
                              transition: "all 0.2s ease",
                              background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                              boxShadow: "0 2px 8px rgba(72, 127, 255, 0.35)",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.transform = "translateY(-2px)";
                              e.currentTarget.style.boxShadow = "0 4px 12px rgba(72, 127, 255, 0.45)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = "translateY(0)";
                              e.currentTarget.style.boxShadow = "0 2px 8px rgba(72, 127, 255, 0.35)";
                            }}
                          >
                            <Icon icon="mdi:pencil-outline" style={{ fontSize: "18px" }} />
                            Review
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!initialLoading && !showEmptyChooser && items.length > 0 && (
            <div
              className="card-footer border-top bg-base py-16 px-24"
              style={{
                background: "#FAFBFC",
                borderTop: "1px solid #E5E7EB",
              }}
            >
              <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
                <div className="text-muted" style={{ fontSize: "14px" }}>
                  Showing <strong>{(page - 1) * pageSize + 1}</strong> to <strong>{Math.min(page * pageSize, total)}</strong> of{" "}
                  <strong>{total.toLocaleString()}</strong> submissions
                </div>
                <div className="d-flex align-items-center gap-3">
                  <div className="d-flex align-items-center gap-2">
                    <label htmlFor="app-reviews-page-size" className="text-muted mb-0" style={{ fontSize: "14px" }}>
                      Show:
                    </label>
                    <select
                      id="app-reviews-page-size"
                      className="form-select form-select-sm"
                      style={{ width: "80px", borderRadius: "6px" }}
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                    >
                      {PAGE_SIZE_OPTIONS.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Pagination currentPage={page} totalCount={total} pageSize={pageSize} onPageChange={setPage} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <AppReviewUpdateModal open={modalOpen} onHide={onModalClose} review={activeReview} onSaved={() => mutate()} />

      <style jsx global>{`
        .app-review-profile-link:hover {
          transform: scale(1.06);
          box-shadow: 0 4px 14px rgba(72, 127, 255, 0.25) !important;
        }
        .app-reviews-refresh-btn:not(:disabled):hover {
          background: rgba(255, 255, 255, 0.18) !important;
          transform: translateY(-1px);
          box-shadow: 0 8px 28px rgba(34, 211, 238, 0.2) !important;
        }
        .app-reviews-refresh-btn:not(:disabled):active {
          transform: translateY(0);
        }
        .app-reviews-refresh-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .app-reviews-hero-card {
          box-shadow: 0 12px 40px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(99, 102, 241, 0.08) !important;
        }
      `}</style>
    </>
  );
}
