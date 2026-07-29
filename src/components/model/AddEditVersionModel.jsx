"use client";
import axiosInstance from "@/axiosInstance/axiosInstance";
import React, { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import toast from "react-hot-toast";
import { useApp } from "@/context/AppContext";

const AddEditVersionModel = ({
  open,
  setOpen,
  rowData,
  setRowData,
  isEdit,
  fetchData,
}) => {
  const [data, setData] = useState({
    platformType: "ios",
    appVersion: "",
    isForceUpdate: false,
    isActive: true,
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const { selectedApp } = useApp();

  const validateForm = () => {
    let errors = {};
    let formIsValid = true;

    if (!data.appVersion) {
      formIsValid = false;
      errors["appVersion"] = "Please enter app version";
    }

    // Validate version format - only numbers and dots (e.g., 1.0.0, 2.5.3, 1.2.3.4)
    const versionPattern = /^[\d.]+$/;
    if (data.appVersion && !versionPattern.test(data.appVersion)) {
      formIsValid = false;
      errors["appVersion"] = "Only numbers and dots are allowed (e.g., 1.0.0, 2.5.3)";
    }

    setErrors(errors);
    return formIsValid;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setData((prevData) => ({
      ...prevData,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleVersionChange = (e) => {
    const value = e.target.value;
    // Only allow numbers and dots
    const filteredValue = value.replace(/[^0-9.]/g, '');
    setData((prevData) => ({
      ...prevData,
      appVersion: filteredValue,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isEdit && !selectedApp?.packageName) {
      toast.error("Please select an app first.");
      return;
    }
    if (validateForm()) {
      setLoading(true);
      try {
        const payload = {
          platformType: data.platformType,
          appVersion: data.appVersion,
          isForceUpdate: data.isForceUpdate || false,
          // Only include isActive when editing, not when adding
          ...(isEdit && { isActive: data.isActive !== undefined ? data.isActive : true }),
          // Include current package name for add
          ...(isEdit ? {} : { packageName: selectedApp.packageName }),
        };

        if (isEdit) {
          await axiosInstance.put(
            `admin/version/update/${rowData._id}`,
            payload
          );
          toast.success("Version updated successfully");
        } else {
          await axiosInstance.post(`admin/version/add`, payload);
          toast.success("Version added successfully");
        }

        fetchData();
        clear();
      } catch (error) {
        toast.error(
          error?.response?.data?.message ||
            error?.message ||
            "Failed to save version"
        );
      } finally {
        setLoading(false);
      }
    }
  };

  const clear = () => {
    setOpen(false);
    setRowData({});
    setData({
      platformType: "ios",
      appVersion: "",
      isForceUpdate: false,
      isActive: true,
    });
    setErrors({});
  };

  useEffect(() => {
    if (isEdit && rowData) {
      setData({
        platformType: rowData.platformType || "ios",
        appVersion: rowData.appVersion || "",
        isForceUpdate: rowData.isForceUpdate || false,
        isActive: rowData.isActive !== undefined ? rowData.isActive : true,
      });
    } else {
      setData({
        platformType: "ios",
        appVersion: "",
        isForceUpdate: false,
        isActive: true,
      });
    }
  }, [isEdit, rowData]);

  return (
    <>
      <Modal
        show={open}
        centered
        size="lg"
        onHide={clear}
        aria-labelledby="versionModalLabel"
        aria-hidden="true"
      >
        <Modal.Header closeButton>
          <Modal.Title id="versionModalLabel">
            {isEdit ? "Update" : "Add"} Version
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="overlay overlay-block cursor-default p-24">
          <div className="card-body pt-0 pb-0">
            <div className="mb-16">
              <label
                htmlFor="platformType"
                className="form-label fw-semibold text-primary-light text-sm mb-8"
              >
                Platform Type
              </label>
              <select
                className="form-select radius-8"
                id="platformType"
                name="platformType"
                onChange={handleChange}
                value={data.platformType}
                disabled={isEdit}
              >
                <option value="ios">iOS</option>
                <option value="android">Android</option>
              </select>
              <span style={{ color: "red", fontSize: "10px" }}>
                {errors["platformType"]}
              </span>
            </div>

            <div className="mb-16">
              <label
                htmlFor="appVersion"
                className="form-label fw-semibold text-primary-light text-sm mb-8"
              >
                App Version <span className="text-secondary-light">(e.g., 1.0.0, 2.5.3)</span>
              </label>
              <input
                type="text"
                className="form-control radius-8"
                id="appVersion"
                name="appVersion"
                placeholder="Enter version (e.g., 1.0.0, 2.5.3)"
                onChange={handleVersionChange}
                value={data.appVersion}
              />
              <span style={{ color: "red", fontSize: "10px" }}>
                {errors["appVersion"]}
              </span>
            </div>

            <div className="mb-16">
              <label
                htmlFor="isForceUpdate"
                className="form-label fw-semibold text-primary-light text-sm mb-8 d-block"
              >
                Force Update Status
              </label>
              <div className="form-switch switch-primary d-flex align-items-center">
                <input
                  className="form-check-input"
                  type="checkbox"
                  role="switch"
                  id="isForceUpdate"
                  name="isForceUpdate"
                  checked={data.isForceUpdate}
                  onChange={handleChange}
                  style={{ width: "3rem", height: "1.5rem", cursor: "pointer" }}
                />
                <label
                  className="form-check-label fw-semibold text-primary-light text-sm ms-3"
                  htmlFor="isForceUpdate"
                  style={{ cursor: "pointer", userSelect: "none" }}
                >
                  {data.isForceUpdate
                    ? "Force Update Enabled"
                    : "Force Update Disabled"}
                </label>
              </div>
            </div>

            {/* Only show Active Status when editing */}
            {isEdit && (
              <div className="mb-16">
                <label
                  htmlFor="isActive"
                  className="form-label fw-semibold text-primary-light text-sm mb-8 d-block"
                >
                  Active Status
                </label>
                <div className="form-switch switch-primary d-flex align-items-center">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    role="switch"
                    id="isActive"
                    name="isActive"
                    checked={data.isActive}
                    onChange={handleChange}
                    style={{ width: "3rem", height: "1.5rem", cursor: "pointer" }}
                  />
                  <label
                    className="form-check-label fw-semibold text-primary-light text-sm ms-3"
                    htmlFor="isActive"
                    style={{ cursor: "pointer", userSelect: "none" }}
                  >
                    {data.isActive ? "Active" : "Inactive"}
                  </label>
                </div>
              </div>
            )}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            onClick={clear}
            className="btn btn-light btn-elevate"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            className="btn btn-primary btn-elevate"
            disabled={loading}
          >
            {loading ? (
              <>
                <span
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                ></span>
                {isEdit ? "Updating..." : "Submitting..."}
              </>
            ) : (
              isEdit ? "Update" : "Submit"
            )}
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default AddEditVersionModel;

