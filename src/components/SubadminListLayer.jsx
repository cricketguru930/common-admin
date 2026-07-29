"use client";

import { Icon } from "@iconify/react/dist/iconify.js";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import toast from "react-hot-toast";
import { createSubadmin, deleteSubadmin, getAllSubadmins, updateSubadmin } from "@/services/subadminApi";
import useAppList from "@/hook/useAppList";
import { SIDEBAR_TABS } from "@/lib/sidebarTabs";

const emptyForm = {
  _id: null,
  name: "",
  email: "",
  password: "",
  allowedApps: [],
  allowedTabs: [],
  isActive: true,
};

const ADMIN_ACTIVITY_UNLOCK_CLICKS = 5;

const SubadminListLayer = () => {
  const router = useRouter();
  const { data: appList = [] } = useAppList();
  const [subadmins, setSubadmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const isEdit = Boolean(form._id);

  const [adminActivityUnlockClicks, setAdminActivityUnlockClicks] = useState(0);

  const handleAdminActivityUnlockTap = useCallback(
    (e) => {
      e?.preventDefault?.();
      e?.stopPropagation?.();
      const next = adminActivityUnlockClicks + 1;
      if (next >= ADMIN_ACTIVITY_UNLOCK_CLICKS) {
        setAdminActivityUnlockClicks(0);
        toast.success("Opening admin login activity");
        router.push("/subadmins/admin-login-activity");
      } else {
        setAdminActivityUnlockClicks(next);
      }
    },
    [adminActivityUnlockClicks, router],
  );

  const loadList = async () => {
    setLoading(true);
    try {
      const list = await getAllSubadmins();
      setSubadmins(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load subadmins");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return subadmins;
    const q = search.trim().toLowerCase();
    return subadmins.filter(
      (s) =>
        (s.email || "").toLowerCase().includes(q) ||
        (s.name || "").toLowerCase().includes(q),
    );
  }, [subadmins, search]);

  const openCreate = () => {
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (sub) => {
    setForm({
      _id: sub._id,
      name: sub.name || "",
      email: sub.email || "",
      password: "",
      allowedApps: (sub.allowedApps || []).map((a) => (typeof a === "string" ? a : a?._id)).filter(Boolean),
      allowedTabs: Array.isArray(sub.allowedTabs) ? sub.allowedTabs : [],
      isActive: sub.isActive !== false,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalOpen(false);
  };

  const toggleApp = (id) => {
    setForm((prev) => {
      const set = new Set(prev.allowedApps);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      return { ...prev, allowedApps: Array.from(set) };
    });
  };

  const toggleTab = (key) => {
    setForm((prev) => {
      const set = new Set(prev.allowedTabs);
      if (set.has(key)) set.delete(key);
      else set.add(key);
      return { ...prev, allowedTabs: Array.from(set) };
    });
  };

  const selectAllApps = () => {
    setForm((prev) => ({ ...prev, allowedApps: appList.map((a) => a._id) }));
  };
  const clearAllApps = () => setForm((prev) => ({ ...prev, allowedApps: [] }));

  const selectAllTabs = () => {
    setForm((prev) => ({ ...prev, allowedTabs: SIDEBAR_TABS.map((t) => t.key) }));
  };
  const clearAllTabs = () => setForm((prev) => ({ ...prev, allowedTabs: [] }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email.trim()) {
      toast.error("Email is required");
      return;
    }
    if (!isEdit && !form.password.trim()) {
      toast.error("Password is required");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim() || null,
        email: form.email.trim(),
        allowedApps: form.allowedApps,
        allowedTabs: form.allowedTabs,
        isActive: form.isActive,
      };
      if (form.password.trim()) payload.password = form.password;

      if (isEdit) {
        await updateSubadmin(form._id, payload);
        toast.success("Subadmin updated");
      } else {
        await createSubadmin(payload);
        toast.success("Subadmin created");
      }
      setModalOpen(false);
      await loadList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save subadmin");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (sub) => {
    const result = await Swal.fire({
      icon: "warning",
      title: "Delete subadmin",
      html: `Are you sure you want to delete <strong>${sub.email}</strong>?`,
      confirmButtonText: "Delete",
      confirmButtonColor: "#f1416c",
      showCancelButton: true,
    });
    if (!result.isConfirmed) return;
    try {
      await deleteSubadmin(sub._id);
      toast.success("Subadmin deleted");
      setSubadmins((prev) => prev.filter((s) => s._id !== sub._id));
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete subadmin");
    }
  };

  return (
    <div className="card h-100 p-0 radius-12">
      <div className="card-header border-bottom bg-base py-16 px-24 d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h6 className="mb-1 fw-semibold d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-link p-0 border-0 d-inline-flex align-items-center"
              aria-label="Tap 5 times to open admin login activity"
              title="Subadmins"
              onClick={handleAdminActivityUnlockTap}
              style={{ color: "#487FFF", lineHeight: 1 }}
            >
              <Icon icon="mdi:account-multiple-plus" style={{ fontSize: 22 }} />
            </button>
            Subadmins
          </h6>
          <p className="text-secondary-light mb-0 text-sm">
            Create subadmins and choose which apps & sidebar tabs they can access.
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <div className="position-relative">
            <Icon icon="ion:search-outline" className="position-absolute top-50 translate-middle-y ms-12 text-secondary-light" />
            <input
              type="text"
              className="form-control form-control-sm ps-40 radius-8"
              placeholder="Search by email or name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ minWidth: 220 }}
            />
          </div>
          <button type="button" className="btn btn-primary-600 d-flex align-items-center gap-2" onClick={openCreate}>
            <Icon icon="ic:baseline-plus" /> Add Subadmin
          </button>
        </div>
      </div>

      <div className="card-body p-24">
        <div className="table-responsive scroll-sm">
          <table className="table bordered-table sm-table mb-0">
            <thead>
              <tr>
                <th>Email</th>
                <th>Name</th>
                <th>Apps</th>
                <th>Tabs</th>
                <th>Status</th>
                <th className="text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-4 text-secondary-light">Loading…</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-4 text-secondary-light">No subadmins yet. Click “Add Subadmin” to create one.</td>
                </tr>
              ) : (
                filtered.map((sub) => {
                  const appNames = (sub.allowedApps || [])
                    .map((a) => (typeof a === "string" ? null : a?.name || a?.packageName))
                    .filter(Boolean);
                  return (
                    <tr key={sub._id}>
                      <td className="fw-semibold">{sub.email}</td>
                      <td>{sub.name || "—"}</td>
                      <td>
                        {appNames.length === 0 ? (
                          <span className="text-secondary-light">None</span>
                        ) : (
                          <div className="d-flex flex-wrap gap-1">
                            {appNames.slice(0, 3).map((n) => (
                              <span key={n} className="badge bg-primary-50 text-primary-600 px-2 py-1 radius-6">{n}</span>
                            ))}
                            {appNames.length > 3 && (
                              <span className="badge bg-neutral-100 text-secondary-light px-2 py-1 radius-6">+{appNames.length - 3}</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="badge bg-info-50 text-info-600 px-2 py-1 radius-6">
                          {Array.isArray(sub.allowedTabs) ? sub.allowedTabs.length : 0} tabs
                        </span>
                      </td>
                      <td>
                        {sub.isActive ? (
                          <span className="bg-success-100 text-success-600 px-12 py-4 rounded-pill fw-medium text-sm">Active</span>
                        ) : (
                          <span className="bg-danger-100 text-danger-600 px-12 py-4 rounded-pill fw-medium text-sm">Disabled</span>
                        )}
                      </td>
                      <td>
                        <div className="d-flex justify-content-center gap-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-light d-flex align-items-center gap-1"
                            onClick={() => openEdit(sub)}
                          >
                            <Icon icon="lucide:edit" /> Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger d-flex align-items-center gap-1"
                            onClick={() => handleDelete(sub)}
                          >
                            <Icon icon="mingcute:delete-2-line" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <SubadminFormModal
          isEdit={isEdit}
          form={form}
          setForm={setForm}
          appList={appList}
          submitting={submitting}
          onClose={closeModal}
          onSubmit={handleSubmit}
          onToggleApp={toggleApp}
          onToggleTab={toggleTab}
          onSelectAllApps={selectAllApps}
          onClearAllApps={clearAllApps}
          onSelectAllTabs={selectAllTabs}
          onClearAllTabs={clearAllTabs}
        />
      )}
    </div>
  );
};

const SubadminFormModal = ({
  isEdit,
  form,
  setForm,
  appList,
  submitting,
  onClose,
  onSubmit,
  onToggleApp,
  onToggleTab,
  onSelectAllApps,
  onClearAllApps,
  onSelectAllTabs,
  onClearAllTabs,
}) => {
  return (
    <div
      className="modal fade show d-block"
      tabIndex={-1}
      role="dialog"
      style={{ background: "rgba(0,0,0,0.45)", overflowY: "auto" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered" role="document">
        <div className="modal-content radius-12">
          <div className="modal-header border-bottom">
            <h5 className="modal-title fw-semibold">{isEdit ? "Edit subadmin" : "Add subadmin"}</h5>
            <button type="button" className="btn-close" onClick={onClose} disabled={submitting} />
          </div>
          <form onSubmit={onSubmit}>
            <div className="modal-body" style={{ maxHeight: "70vh", overflowY: "auto" }}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Name</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Optional display name"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">
                    Email <span className="text-danger">*</span>
                  </label>
                  <input
                    type="email"
                    className="form-control"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="subadmin@example.com"
                    required
                    autoComplete="off"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">
                    Password {isEdit ? <span className="text-secondary-light text-sm">(leave blank to keep current)</span> : <span className="text-danger">*</span>}
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.password}
                    onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder={isEdit ? "••••••••" : "Set a password"}
                    autoComplete="new-password"
                  />
                </div>
                <div className="col-md-6 d-flex align-items-end">
                  <div className="form-check form-switch">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="subadminActive"
                      checked={form.isActive}
                      onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                    />
                    <label className="form-check-label fw-medium" htmlFor="subadminActive">
                      Active
                    </label>
                  </div>
                </div>
              </div>

              <hr className="my-4" />

              <div className="d-flex align-items-center justify-content-between mb-2">
                <h6 className="fw-semibold mb-0">Apps access</h6>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-sm btn-light" onClick={onSelectAllApps}>Select all</button>
                  <button type="button" className="btn btn-sm btn-light" onClick={onClearAllApps}>Clear</button>
                </div>
              </div>
              {appList.length === 0 ? (
                <p className="text-secondary-light text-sm mb-0">No apps available yet. Create an app first.</p>
              ) : (
                <div className="row g-2">
                  {appList.map((app) => {
                    const checked = form.allowedApps.includes(app._id);
                    return (
                      <div className="col-md-6 col-lg-4" key={app._id}>
                        <label className={`d-flex align-items-center gap-2 p-2 border radius-8 ${checked ? "border-primary bg-primary-50" : ""}`} style={{ cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            className="form-check-input m-0"
                            checked={checked}
                            onChange={() => onToggleApp(app._id)}
                          />
                          <span className="text-truncate fw-medium">{app.name || app.packageName || "—"}</span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}

              <hr className="my-4" />

              <div className="d-flex align-items-center justify-content-between mb-2">
                <h6 className="fw-semibold mb-0">Sidebar tabs</h6>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-sm btn-light" onClick={onSelectAllTabs}>Select all</button>
                  <button type="button" className="btn btn-sm btn-light" onClick={onClearAllTabs}>Clear</button>
                </div>
              </div>
              <div className="row g-2">
                {SIDEBAR_TABS.map((tab) => {
                  const checked = form.allowedTabs.includes(tab.key);
                  return (
                    <div className="col-md-6 col-lg-4" key={tab.key}>
                      <label className={`d-flex align-items-center gap-2 p-2 border radius-8 ${checked ? "border-primary bg-primary-50" : ""}`} style={{ cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          className="form-check-input m-0"
                          checked={checked}
                          onChange={() => onToggleTab(tab.key)}
                        />
                        <Icon icon={tab.icon} />
                        <span className="fw-medium">{tab.label}</span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="modal-footer border-top">
              <button type="button" className="btn btn-light" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary-600 d-flex align-items-center gap-2" disabled={submitting}>
                {submitting && <Icon icon="svg-spinners:90-ring-with-bg" />}
                {isEdit ? "Save changes" : "Create subadmin"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default SubadminListLayer;
