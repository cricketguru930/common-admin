"use client";

import axiosInstance from "@/axiosInstance/axiosInstance";
import { Icon } from "@iconify/react";
import moment from "moment";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import Pagination from "./common/Pagination";

const PAGE_SIZE = 20;

const formatPurchaseDateIST = (date) => {
  if (!date) return "—";
  return new Date(date).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

/** Top line for User / Device — location • manufacturer model, or package, or user id (no OS / identifier). */
const userPrimaryFromDoc = (user) => {
  if (!user) {
    return "User not linked";
  }
  const dev = user.deviceInfo || {};
  const geo = [dev.location, [dev.manufacturer, dev.model].filter(Boolean).join(" ")].filter(Boolean).join(" • ");
  if (geo) {
    return geo;
  }
  const pkg = user.packageName && String(user.packageName).trim();
  if (pkg) {
    return pkg;
  }
  const idStr = user._id != null ? String(user._id) : "";
  return idStr ? `User id: ${idStr}` : "—";
};

/** Client filter: search across user id, packageName, deviceInfo (deviceId no longer on user subset) */
const userMatchesDeviceFilter = (user, needle) => {
  if (!needle) return true;
  if (!user) return false;
  const dev = user.deviceInfo || {};
  const hay = [
    user._id,
    user.packageName,
    dev.location,
    dev.manufacturer,
    dev.model,
    dev.identifier,
    dev.osVersion,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(needle);
};

const PlanDetailLayer = () => {
  const { selectedApp, appsReady, apps: contextApps = [] } = useApp();
  const allApps = Array.isArray(contextApps) ? contextApps : [];

  const [packageName, setPackageName] = useState("");
  const [bootstrapped, setBootstrapped] = useState(false);
  const [page, setPage] = useState(1);
  const [uniqueUsersView, setUniqueUsersView] = useState(false);
  const [deviceIdFilter, setDeviceIdFilter] = useState("");
  const [data, setData] = useState({
    transactions: [],
    total: 0,
    page: 1,
    limit: PAGE_SIZE,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!appsReady || bootstrapped) return;
    setPackageName(selectedApp?.packageName || "");
    setBootstrapped(true);
  }, [appsReady, selectedApp?.packageName, bootstrapped]);

  const fetchTransactions = useCallback(async () => {
    if (!bootstrapped) return;
    setLoading(true);
    setError(null);
    try {
      const body = {
        page,
        limit: PAGE_SIZE,
      };
      if (packageName && packageName.trim()) {
        body.packageName = packageName.trim();
      }
      const res = await axiosInstance.post("admin/transaction/get", body);
      const payload = res?.data?.data;
      const list = payload?.transactions ?? [];
      const st = payload?.state ?? {};
      setData({
        transactions: list,
        total: st.total ?? 0,
        page: st.page ?? page,
        limit: st.limit ?? PAGE_SIZE,
        totalPages: st.page_limit ?? 1,
      });
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load transactions");
      setData((prev) => ({
        ...prev,
        transactions: [],
        total: 0,
        totalPages: 0,
      }));
    } finally {
      setLoading(false);
    }
  }, [bootstrapped, packageName, page]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const deviceIdTrim = (deviceIdFilter || "").trim().toLowerCase();
  const transactions = data.transactions || [];
  const txs = deviceIdTrim
    ? transactions.filter((tx) => userMatchesDeviceFilter(tx.userId, deviceIdTrim))
    : transactions;

  const total = data.total || 0;
  const totalPages = data.totalPages || 0;

  const showLoading = !bootstrapped || loading;

  const groupedByUser = useMemo(() => {
    const m = new Map();
    for (const tx of txs) {
      const uid = tx.userId?._id != null ? String(tx.userId._id) : `_nouser_${tx._id}`;
      if (!m.has(uid)) m.set(uid, { user: tx.userId, txs: [] });
      m.get(uid).txs.push(tx);
    }
    m.forEach((g) => {
      g.txs.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    });
    return Array.from(m.values());
  }, [txs]);

  return (
    <div className="row">
      <div className="col-12">
        <div className="card radius-12 border-0 shadow-sm">
          <div className="card-body p-24">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
              <h5 className="mb-0 fw-bold text-dark">Subscription Details</h5>
              <div className="d-flex align-items-center gap-3 flex-wrap">
                <div className="form-check form-switch d-flex align-items-center gap-2 mb-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="unique-users-toggle"
                    checked={uniqueUsersView}
                    onChange={(e) => setUniqueUsersView(e.target.checked)}
                  />
                  <label className="form-check-label text-muted small mb-0" htmlFor="unique-users-toggle">
                    Unique users (group by user)
                  </label>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <label className="form-label mb-0 text-muted small">User / device</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Filter by user id, model, location…"
                    value={deviceIdFilter}
                    onChange={(e) => setDeviceIdFilter(e.target.value)}
                    style={{ minWidth: "160px", maxWidth: "220px" }}
                  />
                </div>
                <div className="d-flex align-items-center gap-2">
                  <label className="form-label mb-0 text-muted small">App (packageName)</label>
                  <select
                    className="form-select form-select-sm"
                    value={packageName}
                    onChange={(e) => {
                      setPackageName(e.target.value);
                      setPage(1);
                    }}
                    style={{ minWidth: "220px" }}
                  >
                    <option value="">All apps</option>
                    {allApps.map((app) => (
                      <option key={app._id || app.packageName} value={app.packageName || ""}>
                        {app.name || app.packageName || app._id}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {error && (
              <div className="alert alert-danger d-flex align-items-center gap-2">
                <Icon icon="mdi:alert-circle" />
                {error}
              </div>
            )}

            {showLoading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-2 text-muted">Loading transactions...</p>
              </div>
            ) : uniqueUsersView ? (
              <>
                {groupedByUser.length === 0 ? (
                  <div className="text-center text-muted py-5 rounded-3 bg-light">
                    <Icon icon="mdi:account-off-outline" style={{ fontSize: "2.5rem" }} />
                    <p className="mb-0 mt-2">No transactions found</p>
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {groupedByUser.map((group, index) => {
                      const sub = group.user;
                      const userPrimary = userPrimaryFromDoc(sub);
                      const latestTxId = group.txs[0]?.transactionId;
                      const uid = sub?._id;
                      const userDetailUrl = uid
                        ? `/user-details/${uid}?returnTo=${encodeURIComponent("/plan-detail")}`
                        : null;
                      return (
                        <div key={uid || `orphan-${index}`} className="card border shadow-sm overflow-hidden">
                          <div className="card-header bg-light d-flex align-items-center justify-content-between flex-wrap gap-2 py-3">
                            <div className="d-flex align-items-center gap-2">
                              {userDetailUrl ? (
                                <Link
                                  href={userDetailUrl}
                                  className="d-inline-flex align-items-center justify-content-center rounded-circle bg-white border text-primary text-decoration-none"
                                  style={{ width: "40px", height: "40px", minWidth: "40px" }}
                                  title="View user detail"
                                >
                                  <Icon icon="mdi:account" width={24} height={24} />
                                </Link>
                              ) : (
                                <span
                                  className="d-inline-flex align-items-center justify-content-center rounded-circle bg-white border text-muted"
                                  style={{ width: "40px", height: "40px", minWidth: "40px" }}
                                  title="No user linked"
                                >
                                  <Icon icon="mdi:account-off" width={24} height={24} />
                                </span>
                              )}
                              <div>
                                <span className="fw-semibold text-dark">{userPrimary}</span>
                                {(latestTxId != null && String(latestTxId).trim()) ? (
                                  <div className="text-muted small text-break">{String(latestTxId).trim()}</div>
                                ) : null}
                              </div>
                            </div>
                            <span className="badge bg-primary">{(group.txs[0] && group.txs[0].packageName) || sub?.packageName || "—"}</span>
                          </div>
                          <div className="card-body p-0">
                            <div className="table-responsive mb-0">
                              <table className="table table-hover align-middle mb-0">
                                <thead className="table-light">
                                  <tr>
                                    <th className="fw-semibold small">Transaction ID</th>
                                    <th className="fw-semibold small">Plan</th>
                                    <th className="fw-semibold small">Price</th>
                                    <th className="fw-semibold small">Credit points</th>
                                    <th className="fw-semibold small">Purchased / created</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {group.txs.map((tx, i) => (
                                    <tr key={tx._id || i}>
                                      <td className="text-muted small text-break">
                                        {tx.transactionId != null && String(tx.transactionId).trim()
                                          ? String(tx.transactionId).trim()
                                          : "—"}
                                      </td>
                                      <td>
                                        <span className="badge bg-success me-1">{tx.planType || "—"}</span>
                                        {tx.startDate && tx.endDate && (
                                          <span className="text-muted small">
                                            {moment(tx.startDate).format("DD MMM YY")} – {moment(tx.endDate).format("DD MMM YY")}
                                          </span>
                                        )}
                                      </td>
                                      <td>{tx.priceString ?? tx.price ?? "—"}</td>
                                      <td>
                                        {tx.creditPoints != null ? (
                                          <span className="badge bg-secondary">{tx.creditPoints}</span>
                                        ) : (
                                          "—"
                                        )}
                                      </td>
                                      <td className="text-muted small">
                                        {formatPurchaseDateIST(tx.purchaseDate || tx.createdAt)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {totalPages > 1 && (
                  <div className="d-flex justify-content-end mt-3">
                    <Pagination
                      currentPage={page}
                      totalCount={total}
                      pageSize={PAGE_SIZE}
                      onPageChange={setPage}
                    />
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th className="fw-semibold">#</th>
                        <th className="fw-semibold" style={{ width: "40px" }}></th>
                        <th className="fw-semibold">User / Device</th>
                        <th className="fw-semibold">Package</th>
                        <th className="fw-semibold">Plan</th>
                        <th className="fw-semibold">Credit points</th>
                        <th className="fw-semibold">Purchased / created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {txs.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center text-muted py-5">
                            <Icon icon="mdi:account-off-outline" style={{ fontSize: "2rem" }} />
                            <p className="mb-0 mt-2">No transactions found</p>
                          </td>
                        </tr>
                      ) : (
                        txs.map((tx, index) => {
                          const sub = tx.userId;
                          const userPrimary = userPrimaryFromDoc(sub);
                          const uid = sub?._id;
                          const userDetailUrl = uid
                            ? `/user-details/${uid}?returnTo=${encodeURIComponent("/plan-detail")}`
                            : null;
                          return (
                            <tr key={tx._id || index}>
                              <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                              <td className="text-center">
                                {userDetailUrl ? (
                                  <Link
                                    href={userDetailUrl}
                                    className="d-inline-flex align-items-center justify-content-center rounded-circle bg-light border text-primary text-decoration-none"
                                    style={{ width: "38px", height: "38px", minWidth: "38px" }}
                                    title="View user detail"
                                  >
                                    <Icon icon="mdi:account" width={22} height={22} />
                                  </Link>
                                ) : (
                                  <span className="text-muted">—</span>
                                )}
                              </td>
                              <td>
                                <div className="small">
                                  <span className="fw-medium text-dark">{userPrimary}</span>
                                  <div className="text-muted mt-1 text-break">
                                    {tx.transactionId != null && String(tx.transactionId).trim()
                                      ? String(tx.transactionId).trim()
                                      : "—"}
                                  </div>
                                </div>
                              </td>
                              <td>
                                <span className="badge bg-light text-dark">{tx.packageName || "—"}</span>
                              </td>
                              <td>
                                <div className="small">
                                  <span className="badge bg-success me-1">{tx.planType || "—"}</span>
                                  {(tx.priceString || tx.price) && <span>{tx.priceString ?? tx.price}</span>}
                                  {tx.startDate && tx.endDate && (
                                    <div className="text-muted">
                                      {moment(tx.startDate).format("DD MMM YY")} – {moment(tx.endDate).format("DD MMM YY")}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td>
                                {tx.creditPoints != null ? (
                                  <span className="badge bg-secondary">{tx.creditPoints}</span>
                                ) : (
                                  <span className="text-muted">—</span>
                                )}
                              </td>
                              <td className="text-muted small">
                                {formatPurchaseDateIST(tx.purchaseDate || tx.createdAt)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="d-flex justify-content-end mt-3">
                    <Pagination
                      currentPage={page}
                      totalCount={total}
                      pageSize={PAGE_SIZE}
                      onPageChange={setPage}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PlanDetailLayer;
