"use client";

import { Icon } from "@iconify/react/dist/iconify.js";
import moment from "moment";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { fetchAdminLoginActivities } from "@/services/activityApi";

const TYPE_FILTERS = [
  { value: "", label: "All" },
  { value: "adminLogin", label: "Super admin" },
  { value: "subadminLogin", label: "Subadmin" },
];

const DAY_FILTERS = [
  { value: "", label: "All time" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7", label: "Last 7 days" },
  { value: "last30", label: "Last 30 days" },
];

const TYPE_META = {
  adminLogin: { label: "Super admin", icon: "mdi:shield-account", color: "#487FFF", bg: "rgba(72,127,255,0.12)" },
  subadminLogin: { label: "Subadmin", icon: "mdi:account-key", color: "#8B5CF6", bg: "rgba(139,92,246,0.12)" },
};

export default function AdminLoginActivityLayer() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageLimit, setPageLimit] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminLoginActivities({
        page,
        limit,
        type: typeFilter || undefined,
        dayPreset: dayFilter || undefined,
      });
      setActivities(Array.isArray(data?.activities) ? data.activities : []);
      setTotal(data?.total ?? 0);
      setPageLimit(data?.state?.page_limit ?? 1);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load admin login activity");
      setActivities([]);
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, dayFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [typeFilter, dayFilter]);

  return (
    <div className="card h-100 p-0 radius-12">
      <div className="card-header border-bottom bg-base py-16 px-24 d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <Link href="/subadmins" className="text-secondary-light text-decoration-none d-inline-flex align-items-center gap-1">
              <Icon icon="mdi:arrow-left" />
              <span className="text-sm">Subadmins</span>
            </Link>
          </div>
          <h6 className="mb-1 fw-semibold d-flex align-items-center gap-2">
            <Icon icon="mdi:history" style={{ color: "#487FFF" }} />
            Admin login activity
          </h6>
          <p className="text-secondary-light mb-0 text-sm">
            Super admin and subadmin panel sign-ins.
          </p>
        </div>
        <button type="button" className="btn btn-outline-primary-600 btn-sm d-flex align-items-center gap-2" onClick={load}>
          <Icon icon="mdi:refresh" />
          Refresh
        </button>
      </div>

      <div className="card-body p-24">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
          <span className="text-sm fw-semibold text-secondary-light">Role:</span>
          {TYPE_FILTERS.map((opt) => (
            <button
              key={opt.value || "all"}
              type="button"
              className={`btn btn-sm ${typeFilter === opt.value ? "btn-primary-600" : "btn-outline-secondary"}`}
              onClick={() => setTypeFilter(opt.value)}
            >
              {opt.label}
            </button>
          ))}
          <span className="text-sm fw-semibold text-secondary-light ms-2">Period:</span>
          {DAY_FILTERS.map((opt) => (
            <button
              key={opt.value || "all-time"}
              type="button"
              className={`btn btn-sm ${dayFilter === opt.value ? "btn-primary-600" : "btn-outline-secondary"}`}
              onClick={() => setDayFilter(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="table-responsive scroll-sm">
          <table className="table bordered-table sm-table mb-0">
            <thead>
              <tr>
                <th>Role</th>
                <th>Name</th>
                <th>Email</th>
                <th>Logged in at</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="text-center py-5">
                    <div className="spinner-border text-primary" role="status" />
                  </td>
                </tr>
              ) : activities.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-5 text-secondary-light">
                    No login activity yet.
                  </td>
                </tr>
              ) : (
                activities.map((row) => {
                  const meta = TYPE_META[row.type] || TYPE_META.adminLogin;
                  const user = row.user || {};
                  return (
                    <tr key={row._id}>
                      <td>
                        <span
                          className="badge d-inline-flex align-items-center gap-1"
                          style={{ background: meta.bg, color: meta.color, fontWeight: 600 }}
                        >
                          <Icon icon={meta.icon} />
                          {meta.label}
                        </span>
                      </td>
                      <td className="fw-medium">{user.name || "—"}</td>
                      <td>{user.email || "—"}</td>
                      <td className="text-secondary-light">
                        {row.createdAt ? moment(row.createdAt).format("DD MMM YYYY, hh:mm A") : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && total > 0 && (
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3">
            <span className="text-sm text-secondary-light">
              {total} {total === 1 ? "login" : "logins"}
            </span>
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span className="text-sm">
                Page {page} of {pageLimit}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={page >= pageLimit}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
