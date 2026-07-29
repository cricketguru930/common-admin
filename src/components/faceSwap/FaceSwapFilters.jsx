"use client";

import React, { useState } from "react";
import { Icon } from "@iconify/react";

const FaceSwapFilters = ({
  searchQuery,
  onSearchChange,
  dateFilter,
  onDateFilterChange,
  customDateRange,
  onCustomDateRangeChange,
  sortOrder,
  onSortOrderChange,
  uniqueOnly,
  onUniqueOnlyChange,
  totalCount,
  uniqueUserImagesCount,
}) => {
  const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);

  return (
    <div className="card mb-4 radius-12">
      <div className="card-body p-24">
        <div className="row g-3 align-items-end">
          {/* Search Input */}
          <div className="col-lg-4 col-md-6">
            <label className="form-label fw-semibold mb-2">Search</label>
            <div className="position-relative">
              <Icon
                icon="mdi:magnify"
                className="position-absolute"
                style={{
                  left: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  fontSize: "20px",
                  color: "#6c757d",
                  zIndex: 1,
                }}
              />
              <input
                type="text"
                className="form-control ps-40"
                placeholder="Search by taskId, userId, status..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
              />
            </div>
          </div>

          {/* Date Filter */}
          <div className="col-lg-3 col-md-6">
            <label className="form-label fw-semibold mb-2">Date Filter</label>
            <select
              className="form-select"
              value={dateFilter || "all"}
              onChange={(e) => {
                const value = e.target.value;
                if (value === "all") {
                  onDateFilterChange(null);
                } else if (value === "custom") {
                  setShowCustomDatePicker(true);
                  onDateFilterChange("custom");
                } else {
                  onDateFilterChange(value);
                }
              }}
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          {/* Custom Date Range - Last N Days */}
          {(showCustomDatePicker || dateFilter === "custom") && (
            <div className="col-lg-3 col-md-6">
              <label className="form-label fw-semibold mb-2">
                Last N Days
              </label>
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
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => {
                    setShowCustomDatePicker(false);
                    onDateFilterChange(null);
                    onCustomDateRangeChange(null);
                  }}
                  title="Clear custom date filter"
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

          {/* Sort Order */}
          <div className="col-lg-2 col-md-6">
            <label className="form-label fw-semibold mb-2">Sort</label>
            <select
              className="form-select"
              value={sortOrder}
              onChange={(e) => onSortOrderChange(e.target.value)}
            >
              <option value="desc">Newest First</option>
              <option value="asc">Oldest First</option>
            </select>
          </div>

          {/* Unique Toggle */}
          <div className="col-lg-3 col-md-6">
            <div className="d-flex align-items-center gap-2">
              <label className="form-label fw-semibold mb-0">
                Unique Images Only
              </label>
              <div
                role="button"
                tabIndex={0}
                onClick={() => onUniqueOnlyChange(!uniqueOnly)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onUniqueOnlyChange(!uniqueOnly);
                  }
                }}
                style={{ cursor: "pointer" }}
              >
                <span
                  style={{
                    width: "48px",
                    height: "24px",
                    borderRadius: "999px",
                    backgroundColor: uniqueOnly ? "#23d58f" : "#6a6a6a",
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "2px",
                    transition: "all 0.2s ease",
                    boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
                  }}
                >
                  <span
                    style={{
                      width: "20px",
                      height: "20px",
                      borderRadius: "50%",
                      backgroundColor: "#ffffff",
                      transform: uniqueOnly
                        ? "translateX(24px)"
                        : "translateX(0)",
                      transition: "transform 0.2s ease",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
                    }}
                  />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Display */}
        <div className="row mt-3 pt-3 border-top">
          <div className="col-md-6">
            <div className="d-flex align-items-center gap-2">
              <Icon icon="mdi:image-multiple" className="text-primary" />
              <span className="fw-semibold">Total Items:</span>
              <span className="text-primary fw-bold">{totalCount}</span>
            </div>
          </div>
          <div className="col-md-6">
            <div className="d-flex align-items-center gap-2">
              <Icon icon="mdi:account-image" className="text-success" />
              <span className="fw-semibold">Unique User Images:</span>
              <span className="text-success fw-bold">
                {uniqueUserImagesCount}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FaceSwapFilters;

