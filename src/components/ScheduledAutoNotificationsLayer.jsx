"use client";

import * as React from "react";
import { Icon } from "@iconify/react/dist/iconify.js";
import moment from "moment";
import { useRouter } from "next/navigation";
import { getScheduledAutoNotifications } from "@/services/notificationApi";
import toast from "react-hot-toast";
import { useApp } from "@/context/AppContext";

const CATEGORY_LABELS = {
  no_action_10min: "Onboarding (10 min, no swap)",
  ad_limit_reached: "Ad limit · plan upsell",
};

/** Icon + color for status (table + summary chips). */
const STATUS_VISUAL = {
  pending: { icon: "mdi:clock-outline", color: "#D97706", label: "Pending" },
  processing: { icon: "mdi:progress-clock", color: "#2563EB", label: "Processing" },
  sent: { icon: "mdi:check-circle-outline", color: "#059669", label: "Sent" },
  cancelled: { icon: "mdi:close-circle-outline", color: "#6B7280", label: "Cancelled" },
  failed: { icon: "mdi:alert-circle-outline", color: "#DC2626", label: "Failed" },
};

const STATUS_ORDER = ["pending", "processing", "sent", "failed", "cancelled"];

function formatCategory(cat) {
  if (!cat) return "—";
  return CATEGORY_LABELS[cat] || cat.replace(/_/g, " ");
}

function statusLabel(st) {
  if (!st) return "—";
  return STATUS_VISUAL[st]?.label || st.charAt(0).toUpperCase() + st.slice(1);
}

function StatusIcon({ status, size = 22 }) {
  const st = status || "pending";
  const v = STATUS_VISUAL[st] || STATUS_VISUAL.pending;
  const label = statusLabel(st);
  return (
    <span
      className="d-inline-flex align-items-center justify-content-center"
      title={label}
      aria-label={label}
      role="img"
    >
      <Icon icon={v.icon} style={{ fontSize: size, color: v.color }} />
    </span>
  );
}

const DATETIME_WITH_SECONDS = "MMM D, YYYY, h:mm:ss A";

/** Single line: date + time with seconds. */
function DateTimeOneLine({ value }) {
  const m = value ? moment(value) : null;
  if (!m || !m.isValid()) {
    return <span className="text-muted">—</span>;
  }
  return <span className="text-dark text-nowrap">{m.format(DATETIME_WITH_SECONDS)}</span>;
}

export default function ScheduledAutoNotificationsLayer() {
  const router = useRouter();
  const { selectedApp } = useApp();
  const packageName = selectedApp?.packageName;

  const [loading, setLoading] = React.useState(true);
  const [items, setItems] = React.useState([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [summary, setSummary] = React.useState({
    pending: 0,
    processing: 0,
    sent: 0,
    cancelled: 0,
    failed: 0,
  });
  const [statusFilter, setStatusFilter] = React.useState("");
  const limit = 15;

  const fetchData = React.useCallback(async () => {
    try {
      setLoading(true);
      const payload = {
        page,
        limit,
        ...(packageName ? { packageName } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      };
      const data = await getScheduledAutoNotifications(payload);
      if (!data || typeof data !== "object") {
        setItems([]);
        setTotal(0);
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotal(typeof data.total === "number" ? data.total : 0);
      if (data.summary && typeof data.summary === "object") {
        setSummary((prev) => ({ ...prev, ...data.summary }));
      }
    } catch (e) {
      console.error(e);
      toast.error("Failed to load scheduled notifications");
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [packageName, page, limit, statusFilter]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  React.useEffect(() => {
    setPage(1);
  }, [packageName, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(total / limit) || 1);
  const totalScheduled = Object.values(summary).reduce((a, b) => a + (Number(b) || 0), 0);

  return (
    <div className="scheduled-auto-notifications">
      {/* Header + filters + stat chips */}
      <div className="card border-0 shadow-sm mb-3 overflow-hidden">
        <div
          className="w-100"
          style={{ height: 3, background: "linear-gradient(90deg, #487fff 0%, #6366f1 100%)" }}
        />
        <div className="card-body p-3 p-md-4">
          <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-3">
            <div className="d-flex gap-3 min-w-0">
              <div
                className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0 border bg-white"
                style={{ width: 52, height: 52, boxShadow: "0 1px 2px rgba(0,0,0,0.06)" }}
              >
                <Icon icon="mdi:calendar-clock" style={{ fontSize: 28, color: "#487fff" }} />
              </div>
              <div className="min-w-0">
                <h5 className="mb-1 fw-semibold text-dark">Scheduled auto notifications</h5>
                <p className="mb-0 small text-muted lh-sm">
                  Strategic notification jobs. All times use your browser timezone.
                </p>
                {packageName ? (
                  <div className="mt-2">
                    <span className="small text-muted me-1">Filtered app</span>
                    <span
                      className="d-inline-block small px-2 py-1 rounded-2 border bg-light text-dark text-truncate"
                      style={{ maxWidth: "100%", verticalAlign: "middle" }}
                      title={packageName}
                    >
                      {packageName}
                    </span>
                  </div>
                ) : (
                  <p className="mb-0 small text-muted mt-2">No app selected — showing all apps.</p>
                )}
              </div>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 flex-shrink-0">
              <div className="d-flex align-items-center gap-1">
                <label htmlFor="scheduled-status-filter" className="small text-muted mb-0 d-none d-sm-inline">
                  Status
                </label>
                <select
                  id="scheduled-status-filter"
                  className="form-select form-select-sm"
                  style={{ width: "auto", minWidth: 160 }}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">All statuses</option>
                  {STATUS_ORDER.map((key) => (
                    <option key={key} value={key}>
                      {statusLabel(key)} ({summary[key] ?? 0})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-primary d-flex align-items-center gap-1"
                onClick={() => fetchData()}
                disabled={loading}
                style={{ borderRadius: 8 }}
              >
                <Icon icon="mdi:refresh" style={{ fontSize: 18 }} />
                Refresh
              </button>
            </div>
          </div>

          <div className="pt-3 border-top">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="small fw-semibold text-secondary text-uppercase" style={{ letterSpacing: "0.04em" }}>
                Summary
              </span>
            </div>
            <div className="d-flex flex-wrap align-items-stretch gap-2">
              {STATUS_ORDER.map((key) => {
                const v = STATUS_VISUAL[key];
                const count = summary[key] ?? 0;
                const active = statusFilter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(active ? "" : key)}
                    className={`btn btn-sm d-flex align-items-center gap-2 border ${
                      active ? "text-white" : "bg-white text-dark"
                    }`}
                    style={{
                      borderRadius: 10,
                      borderColor: active ? v.color : "#E5E7EB",
                      backgroundColor: active ? v.color : undefined,
                      boxShadow: active ? `0 2px 8px ${v.color}40` : "none",
                    }}
                    title={active ? `Clear ${v.label} filter` : `Show only ${v.label}`}
                  >
                    <Icon icon={v.icon} style={{ fontSize: 20, color: active ? "#fff" : v.color }} />
                    <span className="fw-semibold">{count}</span>
                    <span
                      className={`d-none d-md-inline small ${active ? "" : "text-muted"}`}
                      style={active ? { color: "rgba(255,255,255,0.9)" } : undefined}
                    >
                      {v.label}
                    </span>
                  </button>
                );
              })}
              <div
                className="d-flex align-items-center px-3 py-1 ms-md-auto border rounded-2 bg-light small text-muted"
                style={{ borderRadius: 10 }}
              >
                Total in view: <strong className="text-dark ms-1">{totalScheduled}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card border shadow-sm">
        <div className="table-responsive">
          <table
            className="table table-sm table-striped table-bordered align-middle mb-0"
            style={{ fontSize: "0.875rem" }}
          >
            <thead className="table-light">
              <tr>
                <th scope="col" className="text-center" style={{ width: "72px" }}>
                  Status
                </th>
                <th scope="col">Category</th>
                <th scope="col" style={{ whiteSpace: "nowrap" }}>
                  Run at
                </th>
                <th scope="col" style={{ whiteSpace: "nowrap" }}>
                  Created
                </th>
                <th scope="col" style={{ minWidth: "120px" }}>
                  Click
                </th>
                <th scope="col" className="text-center" style={{ width: "72px" }}>
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-5 text-muted">
                    <div className="spinner-border spinner-border-sm text-secondary me-2" role="status" />
                    Loading…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-5 text-muted">
                    No rows match this filter.
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const st = row.status || "pending";
                  const user = row.userId && typeof row.userId === "object" ? row.userId : null;
                  const click = row.click && typeof row.click === "object" ? row.click : {};
                  const clicked = !!click.clicked;
                  const clickedAt = click.clickedAt ? moment(click.clickedAt) : null;
                  return (
                    <tr key={row._id}>
                      <td className="text-center">
                        <StatusIcon status={st} size={24} />
                      </td>
                      <td className="text-dark">{formatCategory(row.category)}</td>
                      <td>
                        <DateTimeOneLine value={row.runAt} />
                      </td>
                      <td>
                        <DateTimeOneLine value={row.createdAt} />
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          {clicked ? (
                            <span className="d-inline-flex align-items-center gap-1 text-success" title="User opened / tapped (click API)">
                              <Icon icon="mdi:cursor-default-click" style={{ fontSize: 20 }} />
                              <span className="small fw-semibold">Yes</span>
                            </span>
                          ) : (
                            <span className="d-inline-flex align-items-center gap-1 text-muted" title="No click recorded yet">
                              <Icon icon="mdi:cursor-default-click-outline" style={{ fontSize: 20 }} />
                              <span className="small">No</span>
                            </span>
                          )}
                        </div>
                        {clicked && clickedAt?.isValid() ? (
                          <div className="mt-1 small text-dark text-nowrap">{clickedAt.format(DATETIME_WITH_SECONDS)}</div>
                        ) : clicked ? (
                          <div className="mt-1 small text-muted">Time n/a</div>
                        ) : null}
                      </td>
                      <td className="text-center">
                        {user?._id ? (
                          <button
                            type="button"
                            className="btn btn-link p-1 rounded-circle border-0"
                            title="View user profile"
                            aria-label="View user profile"
                            onClick={() => router.push(`/user-details/${user._id}`)}
                            style={{
                              lineHeight: 0,
                              color: "#487fff",
                            }}
                          >
                            <Icon icon="mdi:account-circle" style={{ fontSize: 30 }} />
                          </button>
                        ) : (
                          <span className="text-muted small" title="No user linked">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && total > 0 ? (
          <div className="card-footer bg-light py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2 small text-muted">
            <span>
              Page <strong className="text-dark">{page}</strong> of <strong className="text-dark">{totalPages}</strong>
              {" · "}
              <strong className="text-dark">{total}</strong> job{total !== 1 ? "s" : ""}
            </span>
            <div className="btn-group btn-group-sm">
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
