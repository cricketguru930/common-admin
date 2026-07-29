"use client";

import axiosInstance from "@/axiosInstance/axiosInstance";
import { Icon } from "@iconify/react/dist/iconify.js";
import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import moment from "moment";
import AddEditVersionModel from "./model/AddEditVersionModel";
import toast from "react-hot-toast";
import useVersionList from "@/hook/useVersionList";

const VersionListLayer = () => {
  const [open, setOpen] = useState(false);
  const [rowData, setRowData] = useState({});

  const { data, isLoading, error, mutate } = useVersionList();

  const versionList = data || [];

  useEffect(() => {
    if (error) toast.error("Failed to fetch versions");
  }, [error]);

  const handleEdit = (record) => {
    setRowData(record);
    setOpen(true);
  };

  const handleDeleteVersion = async (row) => {
    Swal.fire({
      icon: "warning",
      title: `Are you sure you want to delete ${row?.platformType?.toUpperCase()} version ${row?.appVersion}?`,
      confirmButtonText: "Yes, delete it!",
      confirmButtonColor: "#f1416c",
      showCancelButton: true,
      cancelButtonText: "No, Cancel",
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          await axiosInstance.delete(`admin/version/delete/${row?._id}`);
          toast.success("Version deleted successfully");
          mutate();
        } catch (error) {
          toast.error("Delete failed");
        }
      },
    });
  };

  const handleChangeStatus = async (row, field) => {
    Swal.fire({
      icon: "warning",
      title: `Are you sure you want to change ${row?.platformType?.toUpperCase()} version ${row?.appVersion}'s ${field === "isActive" ? "active" : "force update"} status?`,
      confirmButtonText: "Yes, change it!",
      confirmButtonColor: "#f1416c",
      showCancelButton: true,
      cancelButtonText: "No, Cancel",
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          const updatedBody = {
            [field]: !row?.[field],
          };
          await axiosInstance.put(
            `admin/version/update/${row?._id}`,
            updatedBody
          );
          toast.success("Version updated successfully");
          mutate();
        } catch (error) {
          toast.error("Update failed");
        }
      },
    });
  };

  return (
    <>
      <div className="card h-100 p-0 radius-12">
        <div className="card-header border-bottom bg-base py-16 px-24 d-flex align-items-center flex-wrap gap-3 justify-content-between">
          <h6 className="text-lg mb-0">App Versions</h6>
          <button
            onClick={() => {
              setRowData({});
              setOpen(true);
            }}
            className="btn btn-primary text-sm btn-sm px-12 py-12 radius-8 d-flex align-items-center gap-2"
            disabled={versionList.length > 0}
            title={versionList.length > 0 ? "A version already exists. Please delete it first to add a new one." : ""}
          >
            <Icon icon="ic:baseline-plus" className="icon text-xl line-height-1" />
            Add New Version
          </button>
        </div>
        <div className="card-body p-24">
          <div className="table-responsive scroll-sm">
            <table className="table bordered-table sm-table mb-0">
              <thead>
                <tr>
                  <th scope="col">Platform</th>
                  <th scope="col">App Version</th>
                  <th scope="col">Force Update</th>
                  <th scope="col">Active</th>
                  <th scope="col">Last Update Date</th>
                  <th scope="col" className="text-center">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan="6" className="text-center">
                      Loading...
                    </td>
                  </tr>
                ) : versionList.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center">
                      No version found
                    </td>
                  </tr>
                ) : (
                  versionList.map((version) => (
                    <tr key={version._id}>
                      <td>
                        <span
                          className={`badge ${
                            version.platformType === "ios"
                              ? "bg-dark"
                              : "bg-success"
                          } text-white`}
                        >
                          {version.platformType?.toUpperCase() || "N/A"}
                        </span>
                      </td>
                      <td>
                        <span className="text-md fw-semibold text-secondary-light">
                          {version.appVersion || "N/A"}
                        </span>
                      </td>
                      <td>
                        <div className="form-switch switch-primary d-flex align-items-center gap-3">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            role="switch"
                            id={`force-update-${version._id}`}
                            checked={version.isForceUpdate}
                            onChange={() =>
                              handleChangeStatus(version, "isForceUpdate")
                            }
                          />
                        </div>
                      </td>
                      <td>
                        <div className="form-switch switch-primary d-flex align-items-center gap-3">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            role="switch"
                            id={`active-${version._id}`}
                            checked={version.isActive}
                            onChange={() =>
                              handleChangeStatus(version, "isActive")
                            }
                          />
                        </div>
                      </td>
                      <td>
                        <span className="text-md text-secondary-light">
                          {version.updatedAt
                            ? moment(version.updatedAt).utcOffset("+05:30").format("DD MMM YYYY, hh:mm A")
                            : version.createdAt
                            ? moment(version.createdAt).utcOffset("+05:30").format("DD MMM YYYY, hh:mm A")
                            : "N/A"}
                        </span>
                      </td>
                      <td className="text-center">
                        <button
                          onClick={() => handleEdit(version)}
                          className="w-32-px h-32-px me-8 bg-success-focus text-success-main rounded-circle d-inline-flex align-items-center justify-content-center"
                        >
                          <Icon icon="lucide:edit" />
                        </button>
                        <button
                          onClick={() => handleDeleteVersion(version)}
                          className="w-32-px h-32-px me-8 bg-danger-focus text-danger-main rounded-circle d-inline-flex align-items-center justify-content-center"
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
        </div>
      </div>

      {/* Modal Add/Update Version */}
      <AddEditVersionModel
        open={open}
        setOpen={setOpen}
        rowData={rowData}
        setRowData={setRowData}
        isEdit={Object.keys(rowData).length > 0}
        fetchData={mutate}
      />
    </>
  );
};

export default VersionListLayer;

