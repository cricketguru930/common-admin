"use client";

import React, { useState } from "react";
import { Icon } from "@iconify/react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import moment from "moment";

const DashboardDateFilter = ({
  dateFilter,
  onDateFilterChange,
  customDateRange,
  onCustomDateRangeChange,
  dateRange,
  onDateRangeChange,
}) => {
  const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);
  const [showDateRangePicker, setShowDateRangePicker] = useState(false);

  return (
    <div className="card mb-4 radius-12 shadow-sm">
      <div className="card-body p-24">
        <div className="row g-3">
          {/* Date Filter Dropdown */}
          <div className="col-12 col-md-6 col-lg-4">
            <label className="form-label fw-semibold mb-2">Date Filter</label>
            <select
              className="form-select"
              value={dateFilter || "all"}
              onChange={(e) => {
                const value = e.target.value;
                if (value === "all") {
                  onDateFilterChange(null);
                  setShowCustomDatePicker(false);
                  setShowDateRangePicker(false);
                } else if (value === "custom") {
                  setShowCustomDatePicker(true);
                  setShowDateRangePicker(false);
                  onDateFilterChange("custom");
                } else if (value === "dateRange") {
                  setShowDateRangePicker(true);
                  setShowCustomDatePicker(false);
                  onDateFilterChange("dateRange");
                } else {
                  onDateFilterChange(value);
                  setShowCustomDatePicker(false);
                  setShowDateRangePicker(false);
                }
              }}
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="custom">Last N Days</option>
              <option value="dateRange">Date Range</option>
            </select>
          </div>

          {/* Last N Days Input - Responsive */}
          {(showCustomDatePicker || dateFilter === "custom") && (
            <div className="col-12 col-md-6 col-lg-4">
              <label className="form-label fw-semibold mb-2">Last N Days</label>
              <div className="d-flex gap-2 align-items-center">
                <div className="position-relative flex-grow-1">
                  <input
                    type="number"
                    className="form-control"
                    placeholder="Enter days (e.g., 20)"
                    min="1"
                    value={customDateRange || ""}
                    onChange={(e) => {
                      const days = e.target.value ? parseInt(e.target.value) : null;
                      if (days && days > 0) {
                        onCustomDateRangeChange(days);
                        onDateFilterChange("custom");
                      } else {
                        onCustomDateRangeChange(null);
                        onDateFilterChange(null);
                      }
                    }}
                  />
                </div>
                <button
                  className="btn btn-outline-secondary btn-sm d-flex align-items-center justify-content-center"
                  onClick={() => {
                    setShowCustomDatePicker(false);
                    onDateFilterChange(null);
                    onCustomDateRangeChange(null);
                  }}
                  title="Clear filter"
                  style={{
                    minWidth: "40px",
                    height: "40px",
                  }}
                >
                  <Icon icon="mdi:close" />
                </button>
              </div>
              {customDateRange && (
                <small className="text-muted d-block mt-1">
                  Showing data from last {customDateRange} day{customDateRange !== 1 ? "s" : ""}
                </small>
              )}
            </div>
          )}

          {/* Date Range Picker - Responsive */}
          {(showDateRangePicker || dateFilter === "dateRange") && (
            <div className="col-12 col-md-12 col-lg-8">
              <label className="form-label fw-semibold mb-2">Date Range</label>
              <div className="d-flex gap-2 align-items-center flex-column flex-md-row">
                <DatePicker
                  selected={dateRange?.startDate || null}
                  onChange={(date) => {
                    setShowDateRangePicker(true);
                    onDateRangeChange({
                      startDate: date,
                      endDate: dateRange?.endDate || null,
                    });
                    if (date && !dateRange?.endDate) {
                      onDateFilterChange("dateRange");
                    }
                  }}
                  selectsStart
                  startDate={dateRange?.startDate || null}
                  endDate={dateRange?.endDate || null}
                  placeholderText="Start Date"
                  className="form-control"
                  dateFormat="MM/dd/yyyy"
                />
                <span className="text-muted d-none d-md-inline">to</span>
                <DatePicker
                  selected={dateRange?.endDate || null}
                  onChange={(date) => {
                    setShowDateRangePicker(true);
                    onDateRangeChange({
                      startDate: dateRange?.startDate || null,
                      endDate: date,
                    });
                    if (date && dateRange?.startDate) {
                      onDateFilterChange("dateRange");
                    }
                  }}
                  selectsEnd
                  startDate={dateRange?.startDate || null}
                  endDate={dateRange?.endDate || null}
                  minDate={dateRange?.startDate || null}
                  placeholderText="End Date"
                  className="form-control"
                  dateFormat="MM/dd/yyyy"
                />
                <button
                  className="btn btn-outline-secondary btn-sm d-flex align-items-center justify-content-center"
                  onClick={() => {
                    setShowDateRangePicker(false);
                    onDateFilterChange(null);
                    onDateRangeChange(null);
                  }}
                  title="Clear date range"
                  style={{
                    minWidth: "40px",
                    height: "40px",
                  }}
                >
                  <Icon icon="mdi:close" />
                </button>
              </div>
              {dateRange?.startDate && dateRange?.endDate && (
                <small className="text-muted d-block mt-1">
                  Showing data from {moment(dateRange.startDate).format("MMM DD, YYYY")} to{" "}
                  {moment(dateRange.endDate).format("MMM DD, YYYY")}
                </small>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardDateFilter;

