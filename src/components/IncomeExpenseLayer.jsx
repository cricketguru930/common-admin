"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react/dist/iconify.js";
import { Modal } from "react-bootstrap";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import useSWR from "swr";
import moment from "moment";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/UserAuthContext";
import useAppList from "@/hook/useAppList";
import {
  getIncomeExpenses,
  deleteIncomeExpense,
  updateIncomeExpense,
} from "@/services/incomeExpenseApi";
import IncomeExpenseModal from "./model/IncomeExpenseModal";

/**
 * Delete is hidden by default; tap the header wallet icon 5× to reveal
 * (same pattern as the WaveSpeed key vault). Resets on workspace change
 * or full page refresh.
 */
const DELETE_UNLOCK_CLICKS = 5;

const TYPE_FILTERS = [
  { value: "all", label: "All", icon: "mdi:view-list-outline" },
  { value: "income", label: "Income", icon: "mdi:trending-up" },
  { value: "expense", label: "Expense", icon: "mdi:trending-down" },
];

const STATUS_FILTERS = [
  { value: "all", label: "All", icon: "mdi:checkbox-multiple-blank-outline" },
  { value: "clear", label: "Cleared", icon: "mdi:check-decagram" },
  { value: "pending", label: "Pending", icon: "mdi:clock-outline" },
];

const SORT_BY_OPTIONS = [
  { value: "date", label: "Entry date (newest)" },
  { value: "createdAt", label: "Created at (newest)" },
];

/**
 * SWR key is intentionally a constant string — the GET API is fetched ONCE
 * per app session. All search / type / date / app filtering is done on the
 * client from the cached list. Mutations re-fetch this single cache.
 */
const SWR_KEY = "income-expense:all";

function formatMoney(n) {
  const num = Number(n) || 0;
  return num.toLocaleString(undefined, {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

const IncomeExpenseLayer = () => {
  const { selectedApp, appsReady, apps } = useApp();
  const { isSubadmin } = useAuth() || {};
  const { data: allApps = [] } = useAppList();

  const currentPackage = selectedApp?.packageName || "";

  // Filters (client-side)
  const [selectedPackages, setSelectedPackages] = useState([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sortBy, setSortBy] = useState("date");
  const [appPickerOpen, setAppPickerOpen] = useState(false);
  const appPickerRef = useRef(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  /* --------------------- secret-tap delete unlock ------------------- */
  const [deleteUnlocked, setDeleteUnlocked] = useState(false);
  const [deleteUnlockClicks, setDeleteUnlockClicks] = useState(0);

  /* Reset the unlock whenever the active workspace changes (defense in depth). */
  useEffect(() => {
    setDeleteUnlocked(false);
    setDeleteUnlockClicks(0);
  }, [currentPackage]);

  const handleDeleteUnlockTap = useCallback(
    (e) => {
      e?.preventDefault?.();
      e?.stopPropagation?.();
      if (deleteUnlocked) return;
      const next = deleteUnlockClicks + 1;
      if (next >= DELETE_UNLOCK_CLICKS) {
        setDeleteUnlocked(true);
        setDeleteUnlockClicks(0);
        toast.success("Delete controls unlocked");
      } else {
        setDeleteUnlockClicks(next);
      }
    },
    [deleteUnlocked, deleteUnlockClicks]
  );

  /* --------------------- single fetch (cached) ---------------------- */
  const { data: entries = [], error, isLoading, mutate } = useSWR(
    appsReady ? SWR_KEY : null,
    () => getIncomeExpenses({}),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      keepPreviousData: true,
    }
  );

  useEffect(() => {
    if (error) toast.error(error?.response?.data?.message || "Failed to load entries");
  }, [error]);

  /**
   * Sync the multi-select with the workspace switcher.
   * When the user picks a different workspace from the top-right dropdown,
   * reset the filter to that single app so the page reflects the active
   * workspace immediately (their existing multi-app selection gets replaced
   * — that's the expected behaviour for "switching workspace").
   */
  useEffect(() => {
    if (currentPackage) {
      setSelectedPackages([currentPackage]);
    } else {
      setSelectedPackages([]);
    }
  }, [currentPackage]);

  /* Close the app picker on outside click. */
  useEffect(() => {
    if (!appPickerOpen) return;
    const onClick = (e) => {
      if (appPickerRef.current && !appPickerRef.current.contains(e.target)) {
        setAppPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [appPickerOpen]);

  /* Build a quick lookup from packageName → app meta for table cells. */
  const appByPackage = useMemo(() => {
    const m = new Map();
    for (const a of allApps || []) {
      if (a?.packageName) m.set(a.packageName, a);
    }
    return m;
  }, [allApps]);

  /* Apps the user can pick from (subadmin = restricted via AppContext.apps). */
  const pickableApps = useMemo(() => {
    return (apps || [])
      .filter((a) => a?.packageName)
      .sort((a, b) => String(a?.name || a?.packageName).localeCompare(String(b?.name || b?.packageName)));
  }, [apps]);

  /**
   * Hard guard: entries must always come from a package the current user is
   * allowed to see. This is what kicks in when a subadmin clicks
   * "Clear selection" — without it, the client would briefly show entries
   * from apps the admin never granted them.
   */
  const allowedPackagesSet = useMemo(
    () => new Set(pickableApps.map((a) => a.packageName)),
    [pickableApps]
  );

  /* --------------------- client-side filtering ---------------------- */
  const filteredEntries = useMemo(() => {
    const selectedSet = new Set(selectedPackages);
    const q = search.trim().toLowerCase();
    const fromMs = from ? new Date(from).getTime() : null;
    const toMs = to ? new Date(to + "T23:59:59.999").getTime() : null;

    return (entries || [])
      .filter((e) => {
        if (!allowedPackagesSet.has(e.packageName)) return false;
        if (selectedSet.size > 0 && !selectedSet.has(e.packageName)) return false;
        if (typeFilter !== "all" && e.type !== typeFilter) return false;
        if (statusFilter === "clear" && !e.isClear) return false;
        if (statusFilter === "pending" && e.isClear) return false;
        if (fromMs && new Date(e.date).getTime() < fromMs) return false;
        if (toMs && new Date(e.date).getTime() > toMs) return false;
        if (q) {
          const hay = [e.title, e.userName, e.notes, e.packageName].some((v) =>
            String(v || "").toLowerCase().includes(q)
          );
          if (!hay) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const field = sortBy === "createdAt" ? "createdAt" : "date";
        const aT = a?.[field] ? new Date(a[field]).getTime() : 0;
        const bT = b?.[field] ? new Date(b[field]).getTime() : 0;
        if (bT !== aT) return bT - aT;
        return String(b?._id || "").localeCompare(String(a?._id || ""));
      });
  }, [entries, selectedPackages, typeFilter, statusFilter, search, from, to, sortBy, allowedPackagesSet]);

  /* --------------------- totals (over filtered) --------------------- */
  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    for (const e of filteredEntries) {
      const amt = Number(e.amount) || 0;
      if (e.type === "income") {
        income += amt;
        incomeCount += 1;
      } else if (e.type === "expense") {
        expense += amt;
        expenseCount += 1;
      }
    }
    return {
      income,
      expense,
      balance: income - expense,
      total: filteredEntries.length,
      incomeCount,
      expenseCount,
    };
  }, [filteredEntries]);

  /* --------------------- actions --------------------- */
  const handleAdd = () => {
    if (!currentPackage) {
      toast.error("Select an app first");
      return;
    }
    setEditing(null);
    setModalOpen(true);
  };

  const handleEdit = (entry) => {
    setEditing(entry);
    setModalOpen(true);
  };

  /** Mini-modal state for editing ONLY the `isClear` field of one row. */
  const [statusModal, setStatusModal] = useState({ open: false, entry: null, saving: false });

  const openStatusModal = (entry) => {
    if (!entry?._id) return;
    setStatusModal({ open: true, entry, saving: false });
  };
  const closeStatusModal = () => {
    if (statusModal.saving) return;
    setStatusModal({ open: false, entry: null, saving: false });
  };

  const handleStatusModalSave = async (nextValue) => {
    const entry = statusModal.entry;
    if (!entry?._id) return;
    if (Boolean(entry.isClear) === Boolean(nextValue)) {
      closeStatusModal();
      return;
    }
    setStatusModal((s) => ({ ...s, saving: true }));
    // Optimistic local update so the pill flips instantly.
    mutate(
      (prev) =>
        Array.isArray(prev)
          ? prev.map((e) => (e._id === entry._id ? { ...e, isClear: nextValue } : e))
          : prev,
      { revalidate: false }
    );
    try {
      await updateIncomeExpense(entry._id, { isClear: nextValue });
      toast.success(nextValue ? "Marked as cleared" : "Marked as pending");
      mutate();
      setStatusModal({ open: false, entry: null, saving: false });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update status");
      mutate(); // rollback from server
      setStatusModal((s) => ({ ...s, saving: false }));
    }
  };

  const handleDelete = async (entry) => {
    const { value } = await Swal.fire({
      icon: "warning",
      title: "Delete entry?",
      html: `Delete <strong>"${entry.title}"</strong> (${entry.type})?<br/><span class="text-muted small">This action cannot be undone.</span>`,
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });
    if (!value) return;
    try {
      await deleteIncomeExpense(entry._id);
      toast.success("Entry deleted");
      mutate();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete");
    }
  };

  const clearFilters = () => {
    setTypeFilter("all");
    setStatusFilter("all");
    setSearch("");
    setFrom("");
    setTo("");
    setSortBy("date");
    setSelectedPackages(currentPackage ? [currentPackage] : []);
  };

  const toggleAppSelection = (pkg) => {
    setSelectedPackages((prev) =>
      prev.includes(pkg) ? prev.filter((p) => p !== pkg) : [...prev, pkg]
    );
  };

  const selectAllApps = () => setSelectedPackages(pickableApps.map((a) => a.packageName));
  const selectOnlyCurrent = () =>
    setSelectedPackages(currentPackage ? [currentPackage] : []);

  const showPackageColumn = selectedPackages.length !== 1;

  const hasNonAppFilters =
    Boolean(search || from || to || typeFilter !== "all" || statusFilter !== "all" || sortBy !== "date");
  const showFilterChipsRow = isSubadmin
    ? hasNonAppFilters
    : selectedPackages.length > 0 || hasNonAppFilters;

  return (
    <>
      {/* Header */}
      <div className="card radius-12 border-0 shadow-sm mb-4">
        <div
          className="card-header border-0"
          style={{
            background:
              "linear-gradient(135deg, rgba(72,127,255,0.06) 0%, rgba(139,92,246,0.06) 100%)",
            padding: "20px 24px",
          }}
        >
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3 min-w-0">
              <div
                role={deleteUnlocked ? undefined : "button"}
                tabIndex={deleteUnlocked ? -1 : 0}
                aria-label={deleteUnlocked ? undefined : "Tap 5 times to unlock delete controls"}
                title={deleteUnlocked ? "Delete controls unlocked" : undefined}
                onClick={handleDeleteUnlockTap}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") handleDeleteUnlockTap(e);
                }}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  cursor: deleteUnlocked ? "default" : "pointer",
                  userSelect: "none",
                  outline: deleteUnlocked ? "none" : undefined,
                }}
              >
                <Icon
                  icon={deleteUnlocked ? "mdi:wallet" : "mdi:wallet-outline"}
                  style={{ fontSize: 24, color: "#fff" }}
                />
              </div>
              <div className="min-w-0">
                <h5 className="mb-0 fw-bold text-truncate" style={{ color: "#1F2937", fontSize: 20 }}>
                  Income &amp; Expense
                </h5>
                <p className="mb-0 text-muted text-truncate" style={{ fontSize: 13 }}>
                  {selectedPackages.length === 0 ? (
                    <>Showing all {pickableApps.length} {pickableApps.length === 1 ? "app" : "apps"} you have access to</>
                  ) : selectedPackages.length === 1 ? (
                    <>Ledger for <span className="fw-semibold">{appByPackage.get(selectedPackages[0])?.name || selectedPackages[0]}</span></>
                  ) : (
                    <>Combined ledger for <span className="fw-semibold">{selectedPackages.length} apps</span></>
                  )}
                </p>
              </div>
            </div>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => mutate()}
                className="btn d-flex align-items-center gap-2"
                title="Refresh data"
                style={{
                  borderRadius: 10,
                  padding: "9px 14px",
                  fontWeight: 600,
                  background: "#fff",
                  border: "1px solid #E5E7EB",
                  color: "#374151",
                  fontSize: 13,
                }}
              >
                <Icon icon="mdi:refresh" style={{ fontSize: 18 }} />
                <span className="d-none d-sm-inline">Refresh</span>
              </button>
              <button
                type="button"
                onClick={handleAdd}
                className="btn d-flex align-items-center gap-2"
                style={{
                  borderRadius: 10,
                  padding: "10px 20px",
                  fontSize: 14,
                  fontWeight: 600,
                  background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                  border: "none",
                  boxShadow: "0 4px 12px rgba(72,127,255,0.35)",
                  color: "#fff",
                }}
                disabled={!currentPackage}
              >
                <Icon icon="mdi:plus-circle" style={{ fontSize: 18 }} />
                Add entry
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI cards */}
      <div className="row g-3 mb-4">
        <KpiCard
          title="Total income"
          count={totals.incomeCount}
          value={totals.income}
          icon="mdi:trending-up"
          accent="#10B981"
          gradient="linear-gradient(135deg, #10B981 0%, #059669 100%)"
        />
        <KpiCard
          title="Total expense"
          count={totals.expenseCount}
          value={totals.expense}
          icon="mdi:trending-down"
          accent="#EF4444"
          gradient="linear-gradient(135deg, #EF4444 0%, #DC2626 100%)"
        />
        <KpiCard
          title="Net balance"
          count={totals.total}
          value={totals.balance}
          icon="mdi:scale-balance"
          accent={totals.balance >= 0 ? "#487FFF" : "#F59E0B"}
          gradient={
            totals.balance >= 0
              ? "linear-gradient(135deg, #487FFF 0%, #6366F1 100%)"
              : "linear-gradient(135deg, #F59E0B 0%, #EA580C 100%)"
          }
          showSign
        />
      </div>

      {/* Filters + list card */}
      <div className="card radius-12 border-0 shadow-sm">
        <div className="card-body p-0">
          <div className="p-3 p-md-4 border-bottom" style={{ borderColor: "rgba(0,0,0,0.06)" }}>
            <div className="row g-2 g-md-3 align-items-end">
              {/* App multi-select — hidden for subadmins (workspace switcher only) */}
              {!isSubadmin && (
              <div className="col-12 col-md-6 col-lg-4">
                <label className="form-label small fw-semibold text-muted mb-1">Apps</label>
                <div className="position-relative" ref={appPickerRef}>
                  <button
                    type="button"
                    className="form-control text-start d-flex align-items-center justify-content-between"
                    onClick={() => setAppPickerOpen((o) => !o)}
                    style={{ borderRadius: 10, height: 42, fontSize: 14, background: "#fff" }}
                  >
                    <span className="d-flex align-items-center gap-2 min-w-0">
                      <Icon icon="mdi:apps" style={{ fontSize: 18, color: "#487FFF", flexShrink: 0 }} />
                      <span className="text-truncate">
                        {selectedPackages.length === 0
                          ? pickableApps.length === 1
                            ? appByPackage.get(pickableApps[0].packageName)?.name || pickableApps[0].packageName
                            : `All my apps (${pickableApps.length})`
                          : selectedPackages.length === 1
                          ? appByPackage.get(selectedPackages[0])?.name || selectedPackages[0]
                          : `${selectedPackages.length} apps selected`}
                      </span>
                    </span>
                    <Icon
                      icon={appPickerOpen ? "mdi:chevron-up" : "mdi:chevron-down"}
                      style={{ fontSize: 18, color: "#9CA3AF", flexShrink: 0 }}
                    />
                  </button>

                  {appPickerOpen && (
                    <div
                      className="shadow-lg border bg-white"
                      style={{
                        position: "absolute",
                        top: "calc(100% + 6px)",
                        left: 0,
                        right: 0,
                        borderRadius: 12,
                        borderColor: "rgba(0,0,0,0.08)",
                        zIndex: 1050,
                        maxHeight: 360,
                        overflow: "hidden",
                        display: "flex",
                        flexDirection: "column",
                      }}
                    >
                      <div
                        className="d-flex align-items-center justify-content-between gap-2 px-3 py-2 border-bottom"
                        style={{ borderColor: "rgba(0,0,0,0.06)" }}
                      >
                        <span className="small fw-semibold text-muted">Pick apps to combine</span>
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            onClick={selectAllApps}
                            className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                            style={{ fontSize: 12 }}
                          >
                            Select all
                          </button>
                          <button
                            type="button"
                            onClick={selectOnlyCurrent}
                            className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                            style={{ fontSize: 12 }}
                          >
                            Only current
                          </button>
                        </div>
                      </div>
                      <div className="overflow-auto" style={{ maxHeight: 280 }}>
                        {pickableApps.length === 0 ? (
                          <div className="p-3 text-muted small">No apps available.</div>
                        ) : (
                          pickableApps.map((a) => {
                            const checked = selectedPackages.includes(a.packageName);
                            return (
                              <label
                                key={a._id}
                                className="d-flex align-items-center gap-2 px-3 py-2"
                                style={{ cursor: "pointer", borderTop: "1px solid #F3F4F6" }}
                              >
                                <input
                                  type="checkbox"
                                  className="form-check-input m-0"
                                  checked={checked}
                                  onChange={() => toggleAppSelection(a.packageName)}
                                />
                                <div
                                  className="rounded-3 d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0"
                                  style={{
                                    width: 28,
                                    height: 28,
                                    fontSize: 12,
                                    background:
                                      "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                                  }}
                                >
                                  {(a.name || a.packageName || "A").charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <div className="fw-semibold text-truncate" style={{ fontSize: 13, color: "#1F2937" }}>
                                    {a.name || a.packageName}
                                  </div>
                                  <div className="text-muted text-truncate" style={{ fontSize: 11 }}>
                                    {a.packageName}
                                  </div>
                                </div>
                              </label>
                            );
                          })
                        )}
                      </div>
                      <div className="d-flex justify-content-end gap-2 px-3 py-2 border-top" style={{ borderColor: "rgba(0,0,0,0.06)" }}>
                        <button
                          type="button"
                          onClick={() => setSelectedPackages([])}
                          className="btn btn-sm"
                          style={{
                            borderRadius: 8,
                            background: "#F3F4F6",
                            color: "#374151",
                            border: "none",
                            fontWeight: 600,
                            fontSize: 12,
                          }}
                        >
                          Clear selection
                        </button>
                        <button
                          type="button"
                          onClick={() => setAppPickerOpen(false)}
                          className="btn btn-sm"
                          style={{
                            borderRadius: 8,
                            background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                            color: "#fff",
                            border: "none",
                            fontWeight: 600,
                            fontSize: 12,
                          }}
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              )}

              {/* Search */}
              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label small fw-semibold text-muted mb-1">Search</label>
                <div className="position-relative">
                  <Icon
                    icon="mdi:magnify"
                    style={{
                      position: "absolute",
                      left: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      fontSize: 18,
                      color: "#9CA3AF",
                    }}
                  />
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Title, user, notes…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ borderRadius: 10, height: 42, paddingLeft: 38, fontSize: 14 }}
                  />
                </div>
              </div>

              {/* Date range */}
              <div className="col-6 col-md-3 col-lg-2">
                <label className="form-label small fw-semibold text-muted mb-1">From</label>
                <input
                  type="date"
                  className="form-control"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  style={{ borderRadius: 10, height: 42, fontSize: 14 }}
                />
              </div>
              <div className="col-6 col-md-3 col-lg-2">
                <label className="form-label small fw-semibold text-muted mb-1">To</label>
                <input
                  type="date"
                  className="form-control"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  style={{ borderRadius: 10, height: 42, fontSize: 14 }}
                />
              </div>

              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label small fw-semibold text-muted mb-1">Sort by</label>
                <select
                  className="form-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  style={{ borderRadius: 10, height: 42, fontSize: 14 }}
                >
                  {SORT_BY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Type + Status chips */}
              <div className="col-12 col-lg-1 d-flex gap-2 flex-wrap align-items-end">
                <div className="btn-group" role="group" aria-label="type filter">
                  {TYPE_FILTERS.map((opt) => {
                    const active = typeFilter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setTypeFilter(opt.value)}
                        className="btn d-flex align-items-center gap-1"
                        title={opt.label}
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          padding: "8px 12px",
                          background: active ? "#487FFF" : "#fff",
                          color: active ? "#fff" : "#374151",
                          border: "1px solid #E5E7EB",
                        }}
                      >
                        <Icon icon={opt.icon} style={{ fontSize: 16 }} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Status chip row */}
            <div className="mt-3 d-flex align-items-center flex-wrap gap-2">
              <span className="small fw-semibold text-muted me-1">Status:</span>
              <div className="btn-group" role="group" aria-label="status filter">
                {STATUS_FILTERS.map((opt) => {
                  const active = statusFilter === opt.value;
                  const accent =
                    opt.value === "clear" ? "#10B981" : opt.value === "pending" ? "#F59E0B" : "#487FFF";
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStatusFilter(opt.value)}
                      className="btn d-flex align-items-center gap-1"
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        padding: "6px 12px",
                        background: active ? accent : "#fff",
                        color: active ? "#fff" : "#374151",
                        border: "1px solid #E5E7EB",
                      }}
                    >
                      <Icon icon={opt.icon} style={{ fontSize: 14 }} />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected app chips + clear */}
            {showFilterChipsRow && (
              <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
                {!isSubadmin && selectedPackages.length > 0 && (
                  <span className="small fw-semibold text-muted me-1">Showing:</span>
                )}
                {!isSubadmin &&
                  selectedPackages.map((pkg) => {
                  const meta = appByPackage.get(pkg);
                  return (
                    <span
                      key={pkg}
                      className="badge d-inline-flex align-items-center gap-1"
                      style={{
                        background: "rgba(72,127,255,0.1)",
                        color: "#1d4ed8",
                        padding: "6px 10px",
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      <Icon icon="mdi:apps" style={{ fontSize: 12 }} />
                      {meta?.name || pkg}
                      <button
                        type="button"
                        className="btn p-0 border-0 bg-transparent"
                        onClick={() => toggleAppSelection(pkg)}
                        style={{ color: "#1d4ed8", lineHeight: 1 }}
                        title="Remove"
                      >
                        <Icon icon="mdi:close" style={{ fontSize: 14 }} />
                      </button>
                    </span>
                  );
                })}
                {(hasNonAppFilters || (!isSubadmin && selectedPackages.length !== 1)) && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="btn btn-link text-decoration-none p-0 small fw-semibold ms-2"
                    style={{ color: "#6B7280" }}
                  >
                    Reset filters
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Loading / Error / Empty / Data */}
          {isLoading && !entries.length ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: 280 }}>
              <div className="text-center">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading…</span>
                </div>
                <p className="mt-3 text-muted">Loading entries…</p>
              </div>
            </div>
          ) : error && !entries.length ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: 280 }}>
              <div className="text-center">
                <Icon icon="mdi:alert-circle" style={{ fontSize: 48, color: "#EF4444" }} />
                <p className="mt-3 text-danger">Failed to load entries</p>
              </div>
            </div>
          ) : filteredEntries.length === 0 ? (
            <EmptyState
              icon="mdi:wallet-plus-outline"
              title={entries.length === 0 ? "No entries yet" : "Nothing matches your filters"}
              hint={
                entries.length === 0
                  ? "Click Add entry to record your first income or expense."
                  : "Try adjusting the search, date range, type, or app selection."
              }
              onAction={entries.length === 0 && currentPackage ? handleAdd : null}
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="table-responsive d-none d-md-block">
                <table className="table align-middle mb-0">
                  <thead style={{ background: "#F9FAFB" }}>
                    <tr>
                      <Th>Type</Th>
                      <Th>Title</Th>
                      {showPackageColumn && <Th>App</Th>}
                      <Th>User</Th>
                      <Th className="text-end">Amount</Th>
                      <Th>Date</Th>
                      <Th>Status</Th>
                      <Th>Notes</Th>
                      <Th className="text-end">Actions</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEntries.map((entry) => (
                      <tr key={entry._id} style={{ borderTop: "1px solid #F3F4F6" }}>
                        <td>
                          <TypePill type={entry.type} />
                        </td>
                        <td className="fw-semibold" style={{ color: "#111827" }}>
                          {entry.title}
                        </td>
                        {showPackageColumn && (
                          <td>
                            <AppCell packageName={entry.packageName} appByPackage={appByPackage} />
                          </td>
                        )}
                        <td className="text-muted">{entry.userName || "—"}</td>
                        <td
                          className="text-end fw-bold"
                          style={{ color: entry.type === "income" ? "#047857" : "#b91c1c" }}
                        >
                          {entry.type === "expense" ? "−" : "+"}{formatMoney(entry.amount)}
                        </td>
                        <td className="text-muted small">{moment(entry.date).format("DD MMM YYYY")}</td>
                        <td>
                          <div className="d-inline-flex align-items-center gap-2">
                            <StatusPill isClear={entry.isClear} />
                            <InlineToggleBtn
                              isClear={entry.isClear}
                              onClick={() => openStatusModal(entry)}
                            />
                          </div>
                        </td>
                        <td
                          className="text-muted small"
                          style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                          title={entry.notes || ""}
                        >
                          {entry.notes || "—"}
                        </td>
                        <td>
                          <div className="d-flex gap-1 justify-content-end">
                            <IconBtn
                              icon="mdi:pencil-outline"
                              color="#487FFF"
                              onClick={() => handleEdit(entry)}
                              title="Edit"
                            />
                            {deleteUnlocked && (
                              <IconBtn
                                icon="mdi:delete-outline"
                                color="#EF4444"
                                onClick={() => handleDelete(entry)}
                                title="Delete"
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="d-md-none p-3">
                <div className="d-flex flex-column gap-3">
                  {filteredEntries.map((entry) => (
                    <div
                      key={entry._id}
                      className="p-3"
                      style={{
                        borderRadius: 14,
                        border: "1px solid #E5E7EB",
                        background: "#fff",
                        boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                      }}
                    >
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <div className="min-w-0">
                          <div className="fw-bold text-truncate" style={{ color: "#111827" }}>
                            {entry.title}
                          </div>
                          <div className="text-muted small">{moment(entry.date).format("DD MMM YYYY")}</div>
                          {showPackageColumn && (
                            <div className="mt-1">
                              <AppCell packageName={entry.packageName} appByPackage={appByPackage} compact />
                            </div>
                          )}
                        </div>
                        <TypePill type={entry.type} />
                      </div>
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <div className="text-muted small">{entry.userName || "—"}</div>
                        <div
                          className="fw-bold"
                          style={{ color: entry.type === "income" ? "#047857" : "#b91c1c", fontSize: 16 }}
                        >
                          {entry.type === "expense" ? "−" : "+"}{formatMoney(entry.amount)}
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <StatusPill isClear={entry.isClear} />
                        <InlineToggleBtn
                          isClear={entry.isClear}
                          onClick={() => openStatusModal(entry)}
                        />
                      </div>
                      {entry.notes ? (
                        <div className="text-muted small mb-2" style={{ whiteSpace: "pre-wrap" }}>
                          {entry.notes}
                        </div>
                      ) : null}
                      <div className="d-flex gap-2 justify-content-end">
                        <IconBtn icon="mdi:pencil-outline" color="#487FFF" onClick={() => handleEdit(entry)} title="Edit" />
                        {deleteUnlocked && (
                          <IconBtn icon="mdi:delete-outline" color="#EF4444" onClick={() => handleDelete(entry)} title="Delete" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <IncomeExpenseModal
        open={modalOpen}
        setOpen={setModalOpen}
        entry={editing}
        packageName={currentPackage}
        onSuccess={() => mutate()}
      />

      <StatusEditModal
        open={statusModal.open}
        entry={statusModal.entry}
        saving={statusModal.saving}
        onClose={closeStatusModal}
        onSave={handleStatusModalSave}
      />
    </>
  );
};

/* ----------------------- helpers ----------------------- */

function KpiCard({ title, count, value, icon, accent, gradient, showSign }) {
  const formatted = formatMoney(Math.abs(value));
  const sign = showSign ? (value >= 0 ? "+" : "−") : "";
  return (
    <div className="col-12 col-sm-6 col-lg-4">
      <div
        className="h-100 p-3 p-lg-4"
        style={{
          borderRadius: 16,
          background: "#fff",
          border: "1px solid rgba(0,0,0,0.06)",
          boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: gradient,
            opacity: 0.05,
            pointerEvents: "none",
          }}
        />
        <div className="position-relative d-flex align-items-center gap-3">
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: gradient,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              boxShadow: `0 8px 20px ${accent}40`,
            }}
          >
            <Icon icon={icon} style={{ fontSize: 26, color: "#fff" }} />
          </div>
          <div className="min-w-0">
            <div className="text-muted small fw-semibold text-uppercase" style={{ letterSpacing: 0.4 }}>
              {title}
            </div>
            <div className="d-flex align-items-baseline gap-2 mt-1">
              <span className="fw-bold" style={{ color: accent, fontSize: 22 }}>
                {sign}{formatted}
              </span>
            </div>
            <div className="text-muted small mt-1">{count} {count === 1 ? "entry" : "entries"}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InlineToggleBtn({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Edit status"
      aria-label="Edit status"
      className="btn btn-sm d-inline-flex align-items-center justify-content-center p-0"
      style={{
        width: 28,
        height: 28,
        borderRadius: 8,
        background: "#F3F4F6",
        border: "1px solid #E5E7EB",
        color: "#6B7280",
      }}
    >
      <Icon icon="mdi:pencil-outline" style={{ fontSize: 14 }} />
    </button>
  );
}

/** Mini-modal that updates ONLY the `isClear` field of one entry. */
function StatusEditModal({ open, entry, saving, onClose, onSave }) {
  const initial = Boolean(entry?.isClear);
  const [choice, setChoice] = useState(initial);

  useEffect(() => {
    setChoice(initial);
  }, [initial, entry?._id]);

  const options = [
    {
      value: false,
      label: "Pending",
      hint: "Amount is not yet settled / paid",
      icon: "mdi:clock-outline",
      accent: "#F59E0B",
      soft: "rgba(245, 158, 11, 0.12)",
    },
    {
      value: true,
      label: "Cleared",
      hint: "Money has been paid or received",
      icon: "mdi:check-decagram",
      accent: "#10B981",
      soft: "rgba(16, 185, 129, 0.12)",
    },
  ];

  return (
    <Modal show={open} onHide={onClose} centered size="sm" className="modern-modal">
      <Modal.Header
        className="border-0 pb-0"
        style={{
          background:
            "linear-gradient(135deg, rgba(72, 127, 255, 0.08) 0%, rgba(139, 92, 246, 0.08) 100%)",
          padding: "20px 24px",
          borderRadius: "16px 16px 0 0",
        }}
      >
        <div className="d-flex align-items-center gap-2 w-100">
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: "linear-gradient(135deg, #487FFF, #6366F1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 4px 12px rgba(72,127,255,0.35)",
            }}
          >
            <Icon icon="mdi:pencil-outline" className="text-white" style={{ fontSize: 20 }} />
          </div>
          <div className="flex-grow-1 min-w-0">
            <h5 className="mb-0 fw-bold" style={{ color: "#1F2937", fontSize: 18 }}>
              Edit status
            </h5>
            <p className="mb-0 text-muted text-truncate" style={{ fontSize: 12 }}>
              {entry?.title || "—"}
            </p>
          </div>
        </div>
      </Modal.Header>

      <Modal.Body style={{ padding: 20, background: "#F9FAFB" }}>
        <div className="d-flex flex-column gap-2 mb-3">
          {options.map((opt) => {
            const active = choice === opt.value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => setChoice(opt.value)}
                className="d-flex align-items-center gap-3 p-3 border-0 text-start"
                disabled={saving}
                style={{
                  borderRadius: 12,
                  background: active ? opt.soft : "#fff",
                  border: `2px solid ${active ? opt.accent : "#E5E7EB"}`,
                  cursor: saving ? "not-allowed" : "pointer",
                  transition: "all 0.2s ease",
                  boxShadow: active ? `0 4px 12px ${opt.accent}30` : "none",
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: opt.accent,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Icon icon={opt.icon} className="text-white" style={{ fontSize: 20 }} />
                </div>
                <div className="flex-grow-1 min-w-0">
                  <div className="fw-semibold" style={{ color: active ? opt.accent : "#1F2937", fontSize: 14 }}>
                    {opt.label}
                  </div>
                  <div className="text-muted small">{opt.hint}</div>
                </div>
                {active && (
                  <Icon
                    icon="mdi:check-circle"
                    style={{ fontSize: 22, color: opt.accent, flexShrink: 0 }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="d-flex gap-2 justify-content-end">
          <button
            type="button"
            onClick={onClose}
            className="btn"
            disabled={saving}
            style={{
              borderRadius: 10,
              padding: "8px 18px",
              fontWeight: 600,
              background: "#fff",
              border: "1px solid #E5E7EB",
              color: "#374151",
              fontSize: 14,
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(choice)}
            disabled={saving || choice === initial}
            className="btn d-flex align-items-center gap-2"
            style={{
              borderRadius: 10,
              padding: "8px 18px",
              fontWeight: 600,
              color: "#fff",
              background: "linear-gradient(135deg, #487FFF 0%, #6366F1 100%)",
              border: "none",
              boxShadow: "0 4px 12px rgba(72,127,255,0.35)",
              fontSize: 14,
              opacity: choice === initial && !saving ? 0.6 : 1,
            }}
          >
            {saving ? (
              <>
                <div className="spinner-border spinner-border-sm" style={{ width: 14, height: 14 }} />
                Saving…
              </>
            ) : (
              <>
                <Icon icon="mdi:content-save-edit-outline" style={{ fontSize: 16 }} />
                Save
              </>
            )}
          </button>
        </div>
      </Modal.Body>
    </Modal>
  );
}

function StatusPill({ isClear }) {
  const cleared = Boolean(isClear);
  const label = cleared ? "Cleared" : "Pending";
  return (
    <span
      className="d-inline-flex align-items-center justify-content-center"
      title={label}
      aria-label={label}
      style={{
        width: 28,
        height: 28,
        borderRadius: 999,
        background: cleared ? "rgba(16, 185, 129, 0.12)" : "rgba(245, 158, 11, 0.14)",
        color: cleared ? "#047857" : "#92400E",
      }}
    >
      <Icon
        icon={cleared ? "mdi:check-decagram" : "mdi:clock-outline"}
        style={{ fontSize: 18 }}
      />
    </span>
  );
}

function TypePill({ type }) {
  const isIncome = type === "income";
  const bg = isIncome ? "rgba(16, 185, 129, 0.12)" : "rgba(239, 68, 68, 0.12)";
  const color = isIncome ? "#047857" : "#b91c1c";
  const icon = isIncome ? "mdi:trending-up" : "mdi:trending-down";
  return (
    <span
      className="badge d-inline-flex align-items-center gap-1"
      style={{
        background: bg,
        color,
        fontWeight: 600,
        padding: "6px 10px",
        borderRadius: 999,
        fontSize: 12,
      }}
    >
      <Icon icon={icon} style={{ fontSize: 14 }} />
      {isIncome ? "Income" : "Expense"}
    </span>
  );
}

function AppCell({ packageName, appByPackage, compact = false }) {
  const meta = appByPackage.get(packageName);
  const label = meta?.name || packageName || "—";
  return (
    <div className="d-inline-flex align-items-center gap-2" title={packageName}>
      <div
        className="rounded-3 d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0"
        style={{
          width: compact ? 22 : 28,
          height: compact ? 22 : 28,
          fontSize: compact ? 11 : 12,
          background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
        }}
      >
        {(label || "A").charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0">
        <div
          className="fw-semibold text-truncate"
          style={{ fontSize: compact ? 12 : 13, color: "#1F2937", maxWidth: 180 }}
        >
          {label}
        </div>
        {!compact && (
          <div className="text-muted text-truncate" style={{ fontSize: 11, maxWidth: 180 }}>
            {packageName}
          </div>
        )}
      </div>
    </div>
  );
}

function IconBtn({ icon, color, onClick, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="btn btn-sm d-inline-flex align-items-center justify-content-center"
      style={{
        width: 34,
        height: 34,
        borderRadius: 8,
        background: `${color}15`,
        border: `1px solid ${color}30`,
        color,
        padding: 0,
      }}
    >
      <Icon icon={icon} style={{ fontSize: 18 }} />
    </button>
  );
}

function Th({ children, className = "" }) {
  return (
    <th
      scope="col"
      className={`text-uppercase fw-semibold text-muted small ${className}`}
      style={{ padding: "12px 16px", letterSpacing: 0.4, border: "none", whiteSpace: "nowrap" }}
    >
      {children}
    </th>
  );
}

function EmptyState({ icon, title, hint, onAction }) {
  return (
    <div className="d-flex align-items-center justify-content-center text-center p-5" style={{ minHeight: 280 }}>
      <div>
        <div
          className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3"
          style={{ width: 72, height: 72, background: "#F3F4F6" }}
        >
          <Icon icon={icon} style={{ fontSize: 32, color: "#9CA3AF" }} />
        </div>
        <p className="mb-1 fw-semibold" style={{ color: "#374151" }}>{title}</p>
        <p className="mb-3 text-muted small">{hint}</p>
        {onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="btn btn-primary d-inline-flex align-items-center gap-2"
            style={{
              borderRadius: 10,
              padding: "10px 18px",
              fontWeight: 600,
              background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
              border: "none",
            }}
          >
            <Icon icon="mdi:plus-circle" style={{ fontSize: 18 }} />
            Add entry
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default IncomeExpenseLayer;
