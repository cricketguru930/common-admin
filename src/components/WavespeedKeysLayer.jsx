"use client";

import { Icon } from "@iconify/react/dist/iconify.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import {
  createWavespeedApiKey,
  deleteWavespeedApiKey,
  listWavespeedApiKeys,
  updateWavespeedApiKey,
} from "@/services/wavespeedKeysApi";
import { getAllApps } from "@/services/appApi";
import { fetchWavespeedBalanceFromBrowser } from "@/lib/wavespeedBalance";
import { useApp } from "@/context/AppContext";

function maskKey(key) {
  const s = (key || "").trim();
  if (s.length <= 12) return s ? "••••••••" : "—";
  return `${s.slice(0, 6)}…${s.slice(-4)}`;
}

function formatCredits(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  const n = Number(v);
  return `$${n.toFixed(2)}`;
}

function creditsEqual(a, b) {
  const na = a === null || a === undefined || a === "" ? null : Number(a);
  const nb = b === null || b === undefined || b === "" ? null : Number(b);
  if (na === null && nb === null) return true;
  if (na === null || nb === null) return false;
  if (!Number.isFinite(na) || !Number.isFinite(nb)) return false;
  return Math.abs(na - nb) < 0.0001;
}

/** For UI sections: finished (= $0 or less) vs everything else (positive or unknown balance). */
function rowBalanceBucket(row) {
  const c = row?.credits;
  if (c === null || c === undefined || c === "") return "empty";
  const n = Number(c);
  if (!Number.isFinite(n)) return "empty";
  if (n <= 0) return "finished";
  return "active";
}

function formatShortDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

/** keyId → [{ appId, name, pkg, types: string[] }] */
function buildKeyUsageById(apps) {
  const map = {};
  if (!Array.isArray(apps)) return map;
  for (const app of apps) {
    const pools = app.wavespeedKeyPools || {};
    const triple = [
      ["imageFaceSwap", "Image"],
      ["videoFace", "Video"],
      ["aiKissing", "Kissing"],
    ];
    for (const [poolField, typeLabel] of triple) {
      const raw = pools[poolField];
      if (!raw || typeof raw !== "string") continue;
      for (const id of raw.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean)) {
        if (!map[id]) map[id] = [];
        let slot = map[id].find((u) => String(u.appId) === String(app._id));
        if (!slot) {
          slot = {
            appId: app._id,
            name: (app.name || "").trim() || app.packageName || "App",
            pkg: app.packageName || "",
            types: [],
          };
          map[id].push(slot);
        }
        if (!slot.types.includes(typeLabel)) slot.types.push(typeLabel);
      }
    }
  }
  return map;
}

async function copyTextToClipboard(text) {
  const value = String(text ?? "").trim();
  if (!value) return false;
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** Shared desktop table headers — natural labels (not shouty ALL CAPS). */
function WavespeedKeysTableHeadRow() {
  return (
    <tr>
      <th scope="col" title="Account email for this vault entry">
        Contact
      </th>
      <th scope="col" title="WaveSpeed API secret, partially hidden">
        Masked key
      </th>
      <th scope="col" title="USD balance saved in the vault">
        Credit
      </th>
      <th scope="col" title="Which pool slots use this key (image / video / kissing)">
        Pool use
      </th>
      <th scope="col" className="text-center" title="Last update time for this row">
        Last change
      </th>
      <th scope="col" className="text-center" title="Re-fetch balance from WaveSpeed">
        Refresh
      </th>
      
      <th scope="col" className="text-end" title="Edit row; delete appears after unlocking from the vault icon">
        Manage
      </th>
    </tr>
  );
}

const emptyForm = { email: "", apiKey: "", packageName: "" };

export default function WavespeedKeysLayer() {
  const { selectedApp, appsLoading } = useApp();
  const selectedPkg = (selectedApp?.packageName || "").trim();

  const [rows, setRows] = useState([]);
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [verifiedBalance, setVerifiedBalance] = useState(null);
  const [saving, setSaving] = useState(false);
  const [fetchingBalance, setFetchingBalance] = useState(false);
  /** Row _id → true while that row’s balance is being refreshed from WaveSpeed in the browser. */
  const [rowRefreshLoading, setRowRefreshLoading] = useState({});
  const [search, setSearch] = useState("");

  /**
   * Delete is hidden by default; tap the hero key icon 5× to reveal (same idea as m3u8 unlock on category list).
   * Resets on app change / full page refresh.
   */
  const DELETE_UNLOCK_CLICKS = 5;
  const [deleteUnlocked, setDeleteUnlocked] = useState(false);
  const [deleteUnlockClicks, setDeleteUnlockClicks] = useState(0);

  const usageByKeyId = useMemo(() => buildKeyUsageById(apps), [apps]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, appList] = await Promise.all([listWavespeedApiKeys(), getAllApps()]);
      setRows(Array.isArray(list) ? list : []);
      setApps(Array.isArray(appList) ? appList : []);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load API keys");
      setRows([]);
      setApps([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyForm);
    setVerifiedBalance(null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setDeleteUnlocked(false);
    setDeleteUnlockClicks(0);
  }, [selectedPkg]);

  const handleVaultIconDeleteUnlockTap = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (deleteUnlocked) return;
    const next = deleteUnlockClicks + 1;
    if (next >= DELETE_UNLOCK_CLICKS) {
      setDeleteUnlocked(true);
      setDeleteUnlockClicks(0);
    } else {
      setDeleteUnlockClicks(next);
    }
  }, [deleteUnlocked, deleteUnlockClicks]);

  useEffect(() => {
    if (!modalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [modalOpen, closeModal]);

  const filteredRows = useMemo(() => {
    if (!selectedPkg) return [];
    const list = rows.filter((r) => (r.packageName || "").trim() === selectedPkg);
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((r) => {
      const email = (r.email || "").toLowerCase();
      const pkg = (r.packageName || "").toLowerCase();
      return email.includes(q) || pkg.includes(q);
    });
  }, [rows, search, selectedPkg]);

  const appKeyCount = useMemo(
    () => rows.filter((r) => (r.packageName || "").trim() === selectedPkg).length,
    [rows, selectedPkg],
  );

  const activeFilteredRows = useMemo(
    () => filteredRows.filter((r) => rowBalanceBucket(r) !== "finished"),
    [filteredRows],
  );

  const finishedRows = useMemo(
    () => filteredRows.filter((r) => rowBalanceBucket(r) === "finished"),
    [filteredRows],
  );

  const poolColumnVariantForRow = useCallback(
    (row) => ((usageByKeyId[String(row._id)] || []).length > 0 ? "in-pools" : "not-in-pools"),
    [usageByKeyId],
  );

  /** Keys referenced in pools vs vault-only — all non-depleted keys (unknown or positive balance). */
  const { rowsInPools, rowsNotInPools } = useMemo(() => {
    const inP = [];
    const out = [];
    for (const row of activeFilteredRows) {
      const u = usageByKeyId[String(row._id)] || [];
      if (u.length > 0) inP.push(row);
      else out.push(row);
    }
    return { rowsInPools: inP, rowsNotInPools: out };
  }, [activeFilteredRows, usageByKeyId]);

  const openCreate = () => {
    if (!selectedPkg) return;
    setEditingId(null);
    setForm({ ...emptyForm, packageName: selectedPkg });
    setVerifiedBalance(null);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row._id);
    setVerifiedBalance(null);
    setForm({
      email: row.email || "",
      apiKey: row.apiKey || "",
      packageName: (row.packageName || "").trim(),
    });
    setModalOpen(true);
  };

  const handleVerifyKeyClient = async () => {
    setFetchingBalance(true);
    try {
      const { balance, error } = await fetchWavespeedBalanceFromBrowser(form.apiKey);
      if (balance !== null) {
        setVerifiedBalance(balance);
        toast.success(`Key verified — balance $${balance.toFixed(2)}`);
        return;
      }
      setVerifiedBalance(null);
      toast.error(
        error === "network" || error?.includes?.("Failed to fetch")
          ? "Could not reach WaveSpeed from the browser (often CORS). This key cannot be added until verification succeeds."
          : error || "Could not read balance — key cannot be added.",
      );
    } finally {
      setFetchingBalance(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.apiKey.trim()) {
      toast.error("Email and API key are required");
      return;
    }
    if (!editingId && !selectedPkg) {
      toast.error("Select an app with a package name before adding a key.");
      return;
    }
    if (!editingId) {
      if (verifiedBalance === null || !Number.isFinite(verifiedBalance)) {
        toast.error("Verify the API key with WaveSpeed first — balance is required and cannot be entered manually.");
        return;
      }
    }
    const pkg = selectedPkg || (form.packageName || "").trim() || null;
    const body = editingId
      ? { email: form.email.trim(), apiKey: form.apiKey.trim(), packageName: pkg }
      : {
          email: form.email.trim(),
          apiKey: form.apiKey.trim(),
          credits: verifiedBalance,
          packageName: pkg,
        };
    setSaving(true);
    try {
      if (editingId) {
        await updateWavespeedApiKey(editingId, body);
        toast.success("Key updated");
      } else {
        await createWavespeedApiKey(body);
        toast.success("Key added");
      }
      closeModal();
      await load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleRowRefreshBalance = async (row) => {
    const id = row?._id;
    if (!id || !row?.apiKey?.trim()) {
      toast.error("No API key on this row to refresh.");
      return;
    }
    setRowRefreshLoading((s) => ({ ...s, [id]: true }));
    try {
      const { balance, error } = await fetchWavespeedBalanceFromBrowser(row.apiKey);
      if (balance === null || !Number.isFinite(balance)) {
        toast.error(
          error === "network" || String(error || "").includes("Failed to fetch")
            ? "Could not reach WaveSpeed from the browser (often CORS)."
            : error || "Could not read balance.",
        );
        return;
      }
      if (creditsEqual(row.credits, balance)) {
        toast.success(`Balance unchanged (${formatCredits(balance)}).`);
        return;
      }
      const envelope = await updateWavespeedApiKey(id, { credits: balance });
      const updated = envelope?.data;
      setRows((prev) =>
        prev.map((r) => {
          if (r._id !== id) return r;
          if (updated && typeof updated === "object") return { ...r, ...updated };
          return { ...r, credits: balance };
        }),
      );
      toast.success(`Balance synced: ${formatCredits(row.credits)} → ${formatCredits(balance)}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save new balance");
    } finally {
      setRowRefreshLoading((s) => {
        const next = { ...s };
        delete next[id];
        return next;
      });
    }
  };

  const handleCopyApiKey = async (row, e) => {
    e?.stopPropagation?.();
    const key = (row?.apiKey || "").trim();
    if (!key) {
      toast.error("No API key to copy");
      return;
    }
    const ok = await copyTextToClipboard(key);
    if (ok) toast.success("API key copied to clipboard");
    else toast.error("Could not copy — check browser permissions");
  };

  const handleDelete = async (row) => {
    const r = await Swal.fire({
      icon: "warning",
      title: "Remove key?",
      html: `Remove <strong>${row.email}</strong> from the vault?`,
      showCancelButton: true,
      confirmButtonText: "Remove",
      confirmButtonColor: "#f1416c",
    });
    if (!r.isConfirmed) return;
    try {
      await deleteWavespeedApiKey(row._id);
      toast.success("Key removed");
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Delete failed");
    }
  };

  const balanceStatClass = !editingId
    ? verifiedBalance !== null
      ? "ws-keys-balance-stat is-ok"
      : "ws-keys-balance-stat is-pending"
    : "ws-keys-balance-stat is-pending";

  const renderDesktopRow = (row, poolColumnVariant) => {
    const usages = usageByKeyId[String(row._id)] || [];
    const inPools = poolColumnVariant === "in-pools";
    return (
      <tr key={row._id}>
        <td>
          <span className="fw-semibold text-primary-light">{row.email}</span>
        </td>
        <td>
          <div className="d-inline-flex align-items-center gap-2 flex-wrap">
            <span className="ws-keys-key-chip">{maskKey(row.apiKey)}</span>
            <button
              type="button"
              className="btn btn-sm btn-light border d-inline-flex align-items-center justify-content-center px-2 py-0"
              title="Copy full API key"
              aria-label="Copy API key"
              onClick={(e) => handleCopyApiKey(row, e)}
            >
              <Icon icon="mdi:content-copy" className="text-lg" />
            </button>
          </div>
        </td>
        <td>
          <span className="ws-keys-credit">{formatCredits(row.credits)}</span>
        </td>
        <td>
          {inPools ? (
            <div className="d-flex flex-wrap gap-1">
              {usages.map((u) => (
                <span
                  key={`${row._id}-${u.appId}`}
                  className="ws-keys-usage-pill ws-keys-usage-pill--type-only"
                  title={u.types.join(", ")}
                >
                  {u.types.join(" · ")}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-muted small">—</span>
          )}
        </td>
        <td className="text-center text-sm text-secondary-light">{formatShortDate(row.updatedAt)}</td>
        <td className="text-center">
          <button
            type="button"
            className="btn btn-sm btn-outline-primary d-inline-flex align-items-center justify-content-center"
            title="Re-fetch balance from WaveSpeed"
            disabled={!!rowRefreshLoading[row._id]}
            onClick={() => handleRowRefreshBalance(row)}
          >
            {rowRefreshLoading[row._id] ? (
              <span className="spinner-border spinner-border-sm" aria-hidden />
            ) : (
              <Icon icon="mdi:refresh" className="text-lg" />
            )}
          </button>
        </td>
        <td className="text-end">
          <div className="ws-keys-action-group d-inline-flex align-items-center gap-2 justify-content-end">
            <button type="button" className="btn btn-sm btn-light border" title="Edit" onClick={() => openEdit(row)}>
              <Icon icon="mdi:pencil-outline" className="text-lg" />
            </button>
            {deleteUnlocked && (
              <button type="button" className="btn btn-sm btn-outline-danger" title="Remove" onClick={() => handleDelete(row)}>
                <Icon icon="mdi:delete-outline" className="text-lg" />
              </button>
            )}
          </div>
        </td>
      </tr>
    );
  };

  const renderMobileCard = (row, poolColumnVariant) => {
    const usages = usageByKeyId[String(row._id)] || [];
    const inPools = poolColumnVariant === "in-pools";
    return (
      <div key={row._id} className="ws-keys-mobile-card mb-3">
        <div className="d-flex justify-content-between align-items-start gap-2 mb-8">
          <div className="min-w-0">
            <div className="fw-bold text-primary-light text-truncate">{row.email}</div>
          </div>
          <div className="ws-keys-credit text-nowrap">{formatCredits(row.credits)}</div>
        </div>
        <div className="d-flex align-items-center gap-2 flex-wrap mb-8">
          <span className="ws-keys-key-chip">{maskKey(row.apiKey)}</span>
          <button
            type="button"
            className="btn btn-sm btn-light border d-inline-flex align-items-center justify-content-center px-2 py-0"
            title="Copy full API key"
            onClick={(e) => handleCopyApiKey(row, e)}
          >
            <Icon icon="mdi:content-copy" className="text-lg" />
          </button>
        </div>
        {inPools && usages.length > 0 && (
          <div className="d-flex flex-wrap gap-1 mb-8">
            {usages.map((u) => (
              <span
                key={`m-${row._id}-${u.appId}`}
                className="ws-keys-usage-pill ws-keys-usage-pill--type-only"
                title={u.types.join(", ")}
              >
                {u.types.join(" · ")}
              </span>
            ))}
          </div>
        )}
        <div className="text-xs text-secondary-light mb-12">{formatShortDate(row.updatedAt)}</div>
        <div className="d-flex gap-2 justify-content-stretch flex-wrap">
          <button
            type="button"
            className="btn btn-sm btn-outline-primary d-inline-flex align-items-center justify-content-center gap-1"
            disabled={!!rowRefreshLoading[row._id]}
            onClick={() => handleRowRefreshBalance(row)}
          >
            {rowRefreshLoading[row._id] ? (
              <span className="spinner-border spinner-border-sm" aria-hidden />
            ) : (
              <Icon icon="mdi:refresh" />
            )}
            Balance
          </button>
          <button type="button" className="btn btn-sm btn-light border flex-grow-1" onClick={() => openEdit(row)}>
            <Icon icon="mdi:pencil-outline" className="me-4" />
            Edit
          </button>
          {deleteUnlocked && (
            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(row)}>
              <Icon icon="mdi:delete-outline" />
            </button>
          )}
        </div>
      </div>
    );
  };

  if (appsLoading) {
    return (
      <div className="ws-keys-root">
        <div className="card radius-12 border-0 shadow-sm">
          <div className="card-body d-flex flex-column align-items-center justify-content-center py-5 px-4" style={{ minHeight: 400 }}>
            <div className="spinner-border text-primary mb-3" style={{ width: "3rem", height: "3rem" }} role="status">
              <span className="visually-hidden">Loading…</span>
            </div>
            <p className="text-secondary-light mb-0">Loading app…</p>
          </div>
        </div>
      </div>
    );
  }

  if (!selectedPkg) {
    return (
      <div className="ws-keys-root">
        <div className="card radius-12 border-0 shadow-sm">
          <div className="card-body d-flex flex-column align-items-center justify-content-center py-5 px-4" style={{ minHeight: 400 }}>
            <div
              className="d-flex align-items-center justify-content-center rounded-circle mb-4"
              style={{
                width: 100,
                height: 100,
                background: "linear-gradient(135deg, rgba(72,127,255,0.15) 0%, rgba(108,92,231,0.15) 100%)",
              }}
            >
              <Icon icon="mdi:application" style={{ fontSize: 48, color: "#487FFF" }} />
            </div>
            <h5 className="fw-bold text-secondary mb-2">Select an app to manage WaveSpeed keys</h5>
            <p className="text-secondary-light text-center mb-0" style={{ maxWidth: 360 }}>
              Use the app switcher above. Keys are stored per <strong>package name</strong>; this page lists and adds keys only for the selected app’s package.
            </p>
            <div className="mt-4">
              <span
                className="badge rounded-pill px-4 py-2"
                style={{
                  background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                  color: "#fff",
                  fontSize: 13,
                }}
              >
                <Icon icon="mdi:arrow-up" className="me-2" />
                App switcher at the top
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ws-keys-root">
      <div className="row g-2 g-md-3">
        {/* Hero */}
        <div className="col-12 mb-2">
          <div className="ws-keys-hero">
            <div className="ws-keys-hero-inner">
              <div className="d-flex flex-column gap-3">
                <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center gap-3">
                  <div className="d-flex align-items-start gap-2 min-w-0 ws-keys-hero-brand">
                    <span
                      className="ws-keys-icon-wrap ws-keys-icon-wrap--vault-unlock"
                      role="presentation"
                      onClick={handleVaultIconDeleteUnlockTap}
                      title={deleteUnlocked ? "Delete controls unlocked" : undefined}
                    >
                      <Icon icon="mdi:key-chain-variant" className="text-lg text-primary-600" />
                    </span>
                    <div className="min-w-0">
                      <p className="ws-keys-hero-kicker">Credentials & balance</p>
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <p className="ws-keys-hero-title mb-0" role="heading" aria-level={2}>
                          WaveSpeed key vault
                        </p>
                        <span className="ws-keys-stat-pill text-secondary-light">
                          <Icon icon="mdi:shield-key-outline" width={14} height={14} />
                          {appKeyCount} {appKeyCount === 1 ? "key" : "keys"} for this app
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="ws-keys-search-wrap ws-keys-hero-search w-100 min-w-0 flex-lg-grow-1">
                    <Icon icon="ion:search-outline" className="ws-keys-search-icon" />
                    <input
                      type="search"
                      className="form-control"
                      placeholder="Search by email…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      aria-label="Search keys"
                    />
                  </div>
                  <div className="ws-keys-hero-cta d-flex align-items-center justify-content-stretch justify-content-lg-end flex-shrink-0">
                    <button
                      type="button"
                      className="btn btn-primary w-100 w-lg-auto d-inline-flex align-items-center justify-content-center gap-1"
                      onClick={openCreate}
                    >
                      <Icon icon="mdi:plus-circle-outline" style={{ fontSize: "1.05rem" }} />
                      Add API key
                    </button>
                  </div>
                </div>
                <div className="ws-keys-hero-footer-actions d-flex align-items-center justify-content-end flex-wrap gap-2">
                  <span className="ws-keys-toolbar-meta align-self-center">
                    {filteredRows.length} shown
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline-primary ws-keys-reload d-inline-flex align-items-center justify-content-center gap-2"
                    onClick={load}
                    disabled={loading}
                  >
                    {loading ? <span className="spinner-border spinner-border-sm" /> : <Icon icon="mdi:refresh" className="text-lg" />}
                    Reload
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Data panel */}
        <div className="col-12">
          <div className="ws-keys-panel">
            <div className="card-body p-0">
              {loading ? (
                <div className="ws-keys-loading">
                  <span className="spinner-border text-primary mb-3" role="status" />
                  <p className="text-secondary-light mb-0">Loading keys…</p>
                </div>
              ) : filteredRows.length === 0 ? (
                <div className="ws-keys-empty">
                  <div className="ws-keys-empty-icon">
                    <Icon icon="mdi:key-remove" />
                  </div>
                  <p className="fw-semibold text-primary-light mb-8">No keys for this app</p>
                  <p className="text-secondary-light text-sm mb-16 mx-auto" style={{ maxWidth: 360 }}>
                    {appKeyCount === 0 && !search.trim()
                      ? `No vault keys are tagged with package ${selectedPkg} yet. Add one — it will be saved for this app only.`
                      : "Try another search, or add a new key."}
                  </p>
                  {appKeyCount === 0 && !search.trim() && (
                    <button type="button" className="btn btn-primary radius-8" onClick={openCreate}>
                      Add API key
                    </button>
                  )}
                </div>
              ) : (
                <div className="ws-keys-split-stack">
                  {/* Keys assigned to Image / Video / Kissing pools for this app */}
                  <section
                    className="ws-keys-split-section ws-keys-split-section--pools"
                    aria-labelledby="ws-keys-section-pools"
                  >
                    <div id="ws-keys-section-pools" className="ws-keys-split-head">
                      <div className="ws-keys-section-head-main">
                        <div className="ws-keys-split-head-icon-wrap" aria-hidden>
                          <Icon icon="mdi:link-variant" className="ws-keys-split-head-icon" width={22} height={22} />
                        </div>
                        <div className="ws-keys-section-head-copy">
                          <span className="ws-keys-section-eyebrow">Live rotation</span>
                          <span className="ws-keys-split-head-title d-block">Assigned in app pools</span>
                        </div>
                        <span className="ws-keys-split-section-badge">{rowsInPools.length}</span>
                      </div>
                      <span className="ws-keys-split-head-hint">
                        Keys wired under <strong>Apps → Edit</strong> for this package
                      </span>
                    </div>
                    <div className="ws-keys-table-wrap d-none d-md-block">
                      <table className="table bordered-table mb-0 sm-table">
                        <thead>
                          <WavespeedKeysTableHeadRow />
                        </thead>
                        <tbody>
                          {rowsInPools.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="text-center text-secondary-light py-4 px-3">
                                No keys in pools yet. Open <strong>Apps → Edit</strong> and assign vault keys for Image, Video, or Kissing.
                              </td>
                            </tr>
                          ) : (
                            rowsInPools.map((row) => renderDesktopRow(row, "in-pools"))
                          )}
                        </tbody>
                      </table>
                    </div>
                    <div className="ws-keys-mobile-list d-md-none">
                      {rowsInPools.length === 0 ? (
                        <p className="text-secondary-light text-sm text-center py-3 mb-0">
                          No keys in pools yet. Assign keys in Apps → Edit.
                        </p>
                      ) : (
                        rowsInPools.map((row) => renderMobileCard(row, "in-pools"))
                      )}
                    </div>
                  </section>

                  {/* Vault keys for this package not referenced by any pool */}
                  <section
                    className="ws-keys-split-section ws-keys-split-section--not-pools"
                    aria-labelledby="ws-keys-section-orphan"
                  >
                    <div id="ws-keys-section-orphan" className="ws-keys-split-head">
                      <div className="ws-keys-section-head-main">
                        <div className="ws-keys-split-head-icon-wrap" aria-hidden>
                          <Icon icon="mdi:link-off" className="ws-keys-split-head-icon" width={22} height={22} />
                        </div>
                        <div className="ws-keys-section-head-copy">
                          <span className="ws-keys-section-eyebrow">Reserve</span>
                          <span className="ws-keys-split-head-title d-block">Not in pools</span>
                        </div>
                        <span className="ws-keys-split-section-badge">{rowsNotInPools.length}</span>
                      </div>
                      <span className="ws-keys-split-head-hint">
                        In the vault for this package — assign when you expand capacity
                      </span>
                    </div>
                    <div className="ws-keys-table-wrap d-none d-md-block">
                      <table className="table bordered-table mb-0 sm-table">
                        <thead>
                          <WavespeedKeysTableHeadRow />
                        </thead>
                        <tbody>
                          {rowsNotInPools.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="text-center text-secondary-light py-3 px-3">
                                Every key that still has credit (or unknown balance) is already in a pool.
                              </td>
                            </tr>
                          ) : (
                            rowsNotInPools.map((row) => renderDesktopRow(row, "not-in-pools"))
                          )}
                        </tbody>
                      </table>
                    </div>
                    <div className="ws-keys-mobile-list d-md-none">
                      {rowsNotInPools.length === 0 ? (
                        <p className="text-secondary-light text-sm text-center py-3 mb-0">
                          Nothing in reserve — assign more under Apps → Edit, or see <strong>Finished</strong> for $0 keys.
                        </p>
                      ) : (
                        rowsNotInPools.map((row) => renderMobileCard(row, "not-in-pools"))
                      )}
                    </div>
                  </section>

                  {/* Depleted keys: balance $0 (still in vault; rotate off pools in Apps → Edit if needed) */}
                  <section
                    className="ws-keys-split-section ws-keys-split-section--finished"
                    aria-labelledby="ws-keys-section-finished"
                  >
                    <div id="ws-keys-section-finished" className="ws-keys-split-head">
                      <div className="ws-keys-section-head-main">
                        <div className="ws-keys-split-head-icon-wrap" aria-hidden>
                          <Icon icon="mdi:stamp" className="ws-keys-split-head-icon" width={22} height={22} />
                        </div>
                        <div className="ws-keys-section-head-copy">
                          <span className="ws-keys-section-eyebrow">Archive</span>
                          <span className="ws-keys-split-head-title d-block">Finished (depleted)</span>
                        </div>
                        <span className="ws-keys-split-section-badge">{finishedRows.length}</span>
                      </div>
                      <span className="ws-keys-split-head-hint">
                        Balance is <strong>$0.00</strong> — remove from app pools or replace the key
                      </span>
                    </div>
                    <div className="ws-keys-table-wrap d-none d-md-block">
                      <table className="table bordered-table mb-0 sm-table">
                        <thead>
                          <WavespeedKeysTableHeadRow />
                        </thead>
                        <tbody>
                          {finishedRows.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="text-center text-secondary-light py-3 px-3">
                                No keys with $0 balance. Depleted keys move here automatically.
                              </td>
                            </tr>
                          ) : (
                            finishedRows.map((row) => renderDesktopRow(row, poolColumnVariantForRow(row)))
                          )}
                        </tbody>
                      </table>
                    </div>
                    <div className="ws-keys-mobile-list d-md-none">
                      {finishedRows.length === 0 ? (
                        <p className="text-secondary-light text-sm text-center py-3 mb-0">
                          No depleted keys yet.
                        </p>
                      ) : (
                        finishedRows.map((row) => renderMobileCard(row, poolColumnVariantForRow(row)))
                      )}
                    </div>
                  </section>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div
          className="ws-keys-modal-backdrop"
          role="presentation"
          onClick={(e) => e.target === e.currentTarget && closeModal()}
        >
            <div
            className="ws-keys-modal-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ws-keys-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ws-keys-modal-head ws-keys-modal-head--compact position-relative">
              <p className="ws-keys-modal-eyebrow mb-0">WaveSpeed vault</p>
              <p
                id="ws-keys-modal-title"
                className="ws-keys-modal-title text-primary-light mb-0"
                role="heading"
                aria-level={2}
              >
                {editingId ? "Edit API key" : "Add API key"}
              </p>
              <p className="ws-keys-modal-sub">
                {editingId
                  ? "Update email or secret. Sync USD balance from the table row’s refresh control."
                  : "Verify the key in your browser; balance is saved with the key (no manual entry)."}
              </p>
              <button type="button" className="ws-keys-modal-close" aria-label="Close dialog" onClick={closeModal}>
                <Icon icon="mdi:close" className="text-xl" />
              </button>
            </div>

            <form onSubmit={handleSave} className="ws-keys-modal-form d-flex flex-column flex-grow-1 min-h-0">
              <div className="ws-keys-modal-body-scroll">
                <div className="ws-keys-modal-fields">
                  <div className="ws-keys-modal-field">
                    <label className="ws-keys-field-label" htmlFor="ws-keys-email">
                      Contact email
                    </label>
                    <input
                      id="ws-keys-email"
                      className="form-control ws-keys-input ws-keys-input--modal"
                      value={form.email}
                      onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      placeholder="you@company.com"
                      autoComplete="email"
                      required
                    />
                  </div>

                  <div className="ws-keys-modal-field">
                    <label className="ws-keys-field-label" htmlFor="ws-keys-pkg">
                      App package name
                    </label>
                    <input
                      id="ws-keys-pkg"
                      className="form-control ws-keys-input ws-keys-input--modal font-monospace bg-light"
                      value={selectedPkg}
                      readOnly
                      spellCheck={false}
                      aria-readonly="true"
                    />
                  </div>

                  <div className="ws-keys-modal-field">
                    <label className="ws-keys-field-label" htmlFor="ws-keys-secret">
                      API secret
                    </label>
                    <input
                      id="ws-keys-secret"
                      type="password"
                      className="form-control ws-keys-input ws-keys-input--modal font-monospace"
                      value={form.apiKey}
                      onChange={(e) => {
                        const v = e.target.value;
                        setForm((f) => ({ ...f, apiKey: v }));
                        if (!editingId) setVerifiedBalance(null);
                      }}
                      placeholder="Paste your WaveSpeed API key"
                      required
                      autoComplete="off"
                      spellCheck={false}
                    />
                    {!editingId && (
                      <button
                        type="button"
                        className="btn btn-outline-primary w-100 ws-keys-modal-verify-btn mt-2"
                        onClick={handleVerifyKeyClient}
                        disabled={fetchingBalance || !form.apiKey.trim()}
                      >
                        {fetchingBalance ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2" aria-hidden />
                            Verifying…
                          </>
                        ) : (
                          <>
                            <Icon icon="mdi:shield-check-outline" className="text-lg me-1" />
                            Verify with WaveSpeed
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {!editingId && (
                    <div className="ws-keys-modal-field">
                      <div className="ws-keys-hint-box ws-keys-hint-box--simple">
                        <Icon icon="mdi:information-outline" className="text-primary-600 flex-shrink-0" width={18} height={18} />
                        <span>
                          We call WaveSpeed <code>GET /balance</code> from your browser. Save stays off until that succeeds.
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="ws-keys-modal-field">
                    <div
                      className={`${balanceStatClass} ws-keys-balance-strip`}
                      role="region"
                      aria-label={!editingId ? "Verified balance" : "Stored balance"}
                    >
                      <span className="ws-keys-balance-strip-label">
                        {!editingId ? "Verified balance" : "Stored balance"}
                      </span>
                      <span className="ws-keys-balance-strip-value">
                        {!editingId
                          ? verifiedBalance !== null
                            ? formatCredits(verifiedBalance)
                            : "—"
                          : formatCredits(rows.find((r) => r._id === editingId)?.credits)}
                      </span>
                    </div>
                    {!editingId && (
                      <p className="ws-keys-field-hint ws-keys-field-hint--compact mb-0 mt-2">
                        {verifiedBalance === null ? "Paste your key, tap Verify, then Save." : "Balance looks good — you can save."}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="ws-keys-modal-foot">
                <button type="button" className="btn btn-light border w-100 w-sm-auto" onClick={closeModal}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary ws-keys-btn-primary-solid w-100 w-sm-auto"
                  disabled={saving || (!editingId && verifiedBalance === null)}
                >
                  {saving ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-8" aria-hidden />
                      Saving…
                    </>
                  ) : editingId ? (
                    "Save changes"
                  ) : (
                    "Save key to vault"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
