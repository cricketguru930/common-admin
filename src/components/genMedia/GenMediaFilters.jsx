"use client";

import React from "react";
import { Icon } from "@iconify/react";
import DashboardDateFilter from "../DashboardDateFilter";

const GenMediaFilters = ({
  searchQuery,
  onSearchChange,
  dateFilter,
  onDateFilterChange,
  customDateRange,
  onCustomDateRangeChange,
  dateRange,
  onDateRangeChange,
  sortOrder,
  onSortOrderChange,
  totalCount,
}) => {
  return (
    <>
      {/* Date Filter - Using DashboardDateFilter Component */}
      <DashboardDateFilter
        dateFilter={dateFilter}
        onDateFilterChange={onDateFilterChange}
        customDateRange={customDateRange}
        onCustomDateRangeChange={onCustomDateRangeChange}
        dateRange={dateRange}
        onDateRangeChange={onDateRangeChange}
      />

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
        </div>

        {/* Stats Display */}
        <div className="row mt-3 pt-3 border-top">
          <div className="col-md-12">
            <div className="d-flex align-items-center gap-2">
              <Icon icon="mdi:image-multiple" className="text-primary" />
              <span className="fw-semibold">Total Items:</span>
              <span className="text-primary fw-bold">{totalCount}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
};

export default GenMediaFilters;

