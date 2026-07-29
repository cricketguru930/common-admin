"use client";

import { Icon } from "@iconify/react/dist/iconify.js";
import { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Swal from "sweetalert2";
import toast from "react-hot-toast";
import Pagination from "./common/Pagination";
import AddEditAppModel from "./model/AddEditAppModel";
import useAppList from "@/hook/useAppList";
import axiosInstance from "@/axiosInstance/axiosInstance";
import { useImageUrl, resolveAppIconSrc, appIconImgProps } from "@/lib/imageUtils";

const AppListLayer = () => {
  const searchParams = useSearchParams();
  const getImageUrl = useImageUrl();
  const { data: appList = [], isLoading, error, mutate } = useAppList();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState(null); // true | false | null (all)
  const [modalOpen, setModalOpen] = useState(false);
  const [rowData, setRowData] = useState({});

  useEffect(() => {
    if (searchParams.get("openCreate") === "1") {
      setRowData({});
      setModalOpen(true);
    }
  }, [searchParams]);

  const filtered = useMemo(() => {
    let list = [...(Array.isArray(appList) ? appList : [])];
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter(
        (app) =>
          (app.name || "").toLowerCase().includes(q) ||
          (app.packageName || "").toLowerCase().includes(q)
      );
    }
    if (activeFilter !== null) {
      list = list.filter((app) => app.isActive === activeFilter);
    }
    return list;
  }, [appList, searchTerm, activeFilter]);

  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  const totalPages = Math.ceil(filtered.length / pageSize) || 1;

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) setCurrentPage(1);
  }, [currentPage, totalPages]);

  useEffect(() => {
    if (error) toast.error("Failed to load apps");
  }, [error]);

  const handleAdd = () => {
    setRowData({});
    setModalOpen(true);
  };

  const handleEdit = (app) => {
    setRowData(app);
    setModalOpen(true);
  };

  const handleDelete = async (app) => {
    const result = await Swal.fire({
      icon: "warning",
      title: "Delete App",
      html: `Are you sure you want to delete <strong>${app.name || app.packageName || "this app"}</strong>?`,
      confirmButtonText: "Delete",
      confirmButtonColor: "#f1416c",
      showCancelButton: true,
      cancelButtonText: "Cancel",
    });
    if (!result.isConfirmed) return;
    try {
      await axiosInstance.delete(`admin/app/delete/${app._id}`);
      toast.success("App deleted successfully");
      mutate();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  const handleToggleActive = async (app) => {
    try {
      await axiosInstance.put(`admin/app/update/${app._id}`, {
        isActive: !app.isActive,
      });
      toast.success("App status updated");
      mutate();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Update failed");
    }
  };

  const hasFilters = searchTerm || activeFilter !== null;

  return (
    <>
      <div className="card h-100 p-0 radius-12">
        <div
          className="card-header border-bottom bg-base py-16 px-24 d-flex align-items-center flex-wrap gap-3 justify-content-between"
          style={{
            position: "sticky",
            top: "4.5rem",
            zIndex: 1,
            backgroundColor: "var(--bs-body-bg, #fff)",
            boxShadow: "0 2px 8px rgba(0, 0, 0, 0.05)",
          }}
        >
          <div className="navbar-search">
            <input
              type="text"
              name="search"
              placeholder="Search by name or package"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
            <Icon icon="ion:search-outline" className="icon" />
          </div>
          <div className="d-flex align-items-center gap-2">
            <select
              className="form-select form-select-sm"
              style={{ minWidth: "120px" }}
              value={
                activeFilter === null
                  ? "all"
                  : activeFilter
                  ? "active"
                  : "inactive"
              }
              onChange={(e) => {
                const v = e.target.value;
                setActiveFilter(
                  v === "all" ? null : v === "active"
                );
                setCurrentPage(1);
              }}
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm px-3 py-2 d-flex align-items-center gap-2"
                onClick={() => {
                  setSearchTerm("");
                  setActiveFilter(null);
                  setCurrentPage(1);
                }}
                title="Clear filters"
              >
                <Icon icon="mdi:filter-off" className="icon" />
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={handleAdd}
              className="btn btn-primary btn-sm px-12 py-12 radius-8 d-flex align-items-center gap-2"
            >
              <Icon icon="ic:baseline-plus" className="icon text-lg" />
              Add App
            </button>
          </div>
        </div>
        <div className="card-body p-24">
          <div className="table-responsive scroll-sm">
            <table className="table bordered-table sm-table mb-0">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">App</th>
                  <th scope="col">Package</th>
                  <th scope="col">Credits</th>
                  <th scope="col">Redeem code</th>
                  <th scope="col">Daily Ad Limit</th>
                  <th scope="col">Image provider</th>
                  <th scope="col">MaxStudio key</th>
                  <th scope="col">Wavespeed key</th>
                  <th scope="col">Allow Duplicate</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-center">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan="12" className="text-center py-5">
                      <div className="spinner-border text-primary" />
                      <p className="mb-0 mt-2 small text-muted">Loading apps...</p>
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan="11" className="text-center py-5 text-muted">
                      No apps found
                    </td>
                  </tr>
                ) : (
                  paginated.map((app, index) => (
                    <tr key={app._id}>
                      <td>
                        {(currentPage - 1) * pageSize + index + 1}
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          {app.image ? (
                            <img
                              src={resolveAppIconSrc(app.image, getImageUrl)}
                              alt=""
                              className="rounded"
                              style={{
                                width: "40px",
                                height: "40px",
                                objectFit: "cover",
                              }}
                              {...appIconImgProps}
                              onError={(e) => {
                                e.target.style.display = "none";
                              }}
                            />
                          ) : (
                            <div
                              className="rounded d-flex align-items-center justify-content-center bg-primary-50 text-primary"
                              style={{ width: "40px", height: "40px" }}
                            >
                              <Icon icon="mdi:application" className="icon text-xl" />
                            </div>
                          )}
                          <span className="fw-semibold text-primary-light">
                            {app.name || "—"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <code className="text-sm">{app.packageName || "—"}</code>
                      </td>
                      <td>
                        <span className="badge bg-primary-50 text-primary">
                          {app.creditPoints ?? 0} pts
                        </span>
                      </td>
                      <td>
                        {app.redeemCode ? (
                          <code className="text-sm text-primary-light">{app.redeemCode}</code>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td>
                        <span className="text-primary-light">
                          {app.maxDailyAdImageLimit != null ? `${app.maxDailyAdImageLimit} / day` : "Unlimited"}
                        </span>
                      </td>
                      <td>
                        <span className="text-primary-light text-capitalize small">
                          {app.imageService === "wavespeed"
                            ? "Wavespeed"
                            : app.imageService === "maxstudio"
                            ? "MaxStudio"
                            : "Default"}
                        </span>
                      </td>
                      <td>
                        <span className="text-muted small">
                          {app.maxStudioApiKey ? "Set" : "—"}
                        </span>
                      </td>
                      <td>
                        <span className="text-muted small">
                          {(() => {
                            const pools = app.wavespeedKeyPools;
                            let n = 0;
                            if (pools && typeof pools === "object") {
                              for (const k of ["imageFaceSwap", "videoFace", "aiKissing"]) {
                                const s = pools[k];
                                if (s && String(s).trim()) {
                                  n += String(s)
                                    .split(/[,\s]+/)
                                    .map((x) => x.trim())
                                    .filter(Boolean).length;
                                }
                              }
                            }
                            if (n > 0) return `${n} pool ref(s)`;
                            return app.wavespeedApiKey ? "Legacy key" : "—";
                          })()}
                        </span>
                      </td>
                      <td>
                        <span className="text-primary-light">
                          {app.allowDuplicateRecord ? "Yes" : "No"}
                        </span>
                      </td>
                      <td>
                        <div className="form-switch switch-primary d-flex align-items-center">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            role="switch"
                            checked={app.isActive !== false}
                            onChange={() => handleToggleActive(app)}
                          />
                        </div>
                      </td>
                      <td className="text-center">
                        <button
                          type="button"
                          onClick={() => handleEdit(app)}
                          className="w-32-px h-32-px me-8 bg-success-focus text-success-main rounded-circle d-inline-flex align-items-center justify-content-center"
                          title="Edit"
                        >
                          <Icon icon="lucide:edit" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(app)}
                          className="w-32-px h-32-px bg-danger-focus text-danger-main rounded-circle d-inline-flex align-items-center justify-content-center"
                          title="Delete"
                        >
                          <Icon icon="mingcute:delete-2-line" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="d-flex align-items-center justify-content-end flex-wrap gap-2 mt-24">
            <div className="d-flex align-items-center gap-2">
              <label htmlFor="pageSize">Show</label>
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
              totalCount={filtered.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          </div>
        </div>
      </div>

      <AddEditAppModel
        open={modalOpen}
        setOpen={setModalOpen}
        rowData={rowData}
        setRowData={setRowData}
        isEdit={Object.keys(rowData).length > 0}
        fetchData={mutate}
      />
    </>
  );
};

export default AppListLayer;
