"use client";
import React, { useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import { useDashboardData } from "@/hook/useDashboardData";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import moment from "moment";
import { useApp } from "@/context/AppContext";
import { readAppDashboardCounts } from "@/lib/creationStats";

const UnitCountOne = ({ packageName, dateFilter, customDateRange, dateRange, onDateFilterChange, onCustomDateRangeChange, onDateRangeChange }) => {
  // Only fetch dashboard data once the app list is resolved — otherwise we'd
  // fire one request without `packageName` and another one with it on refresh.
  const { selectedApp, appsReady } = useApp();
  const { data, error, isLoading } = useDashboardData(dateFilter, customDateRange, dateRange, packageName, appsReady);
  const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);
  const [showDateRangePicker, setShowDateRangePicker] = useState(false);

  const { activeUsers, totalGenerateImage } = readAppDashboardCounts(selectedApp?.creationStats);

  const statsCards = [
    {
      id: 1,
      title: "Total Users",
      value: activeUsers,
      icon: "gridicons:multiple-users",
      gradient: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
      bgColor: "#667eea",
      iconBg: "rgba(102, 126, 234, 0.1)",
    },
    {
      id: 2,
      title: "Total Generated Images",
      value: totalGenerateImage,
      icon: "mdi:image-multiple",
      gradient: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
      bgColor: "#f5576c",
      iconBg: "rgba(245, 87, 108, 0.1)",
    },
    {
      id: 3,
      title: "Total Subscription",
      value: data?.data?.inAppPurchaseUsers || 0,
      icon: "fa-solid:award",
      gradient: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
      bgColor: "#4facfe",
      iconBg: "rgba(79, 172, 254, 0.1)",
    },
    {
      id: 4,
      title: "Total Block Users",
      value: data?.data?.blockedUsers || 0,
      icon: "fluent:people-20-filled",
      gradient: "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)",
      bgColor: "#43e97b",
      iconBg: "rgba(67, 233, 123, 0.1)",
    },
  ];

  if (isLoading) {
    return (
      <div className="row">
        <div className="col-12">
          <div className="card radius-12">
            <div className="card-body p-24 text-center">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="mt-3 text-muted">Loading dashboard data...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="row">
        <div className="col-12">
          <div className="card radius-12">
            <div className="card-body p-24 text-center">
              <Icon icon="mdi:alert-circle" style={{ fontSize: "48px", color: "#EF4444" }} />
              <p className="mt-3 text-danger">Failed to load dashboard data</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="row gy-4">
      {/* Date Filter Section - Right Corner Only */}
      <div className="col-12 mb-2">
        <div className="d-flex justify-content-end">
          <div className="position-relative">
            <div className="d-flex align-items-center gap-2">
              {(dateFilter || customDateRange || dateRange) && (
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => {
                    onDateFilterChange(null);
                    onCustomDateRangeChange(null);
                    onDateRangeChange(null);
                    setShowCustomDatePicker(false);
                    setShowDateRangePicker(false);
                  }}
                  style={{
                    borderRadius: "6px",
                    fontSize: "11px",
                    padding: "4px 8px",
                    border: "1px solid #E5E7EB",
                    height: "32px",
                  }}
                >
                  <Icon icon="mdi:close" style={{ fontSize: "12px", marginRight: "2px" }} />
                  Clear
                </button>
              )}
              <div className="position-relative" style={{ width: "170px" }}>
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
                  style={{
                    borderRadius: "6px",
                    border: "1px solid #E5E7EB",
                    fontSize: "13px",
                    height: "32px",
                    cursor: "pointer",
                    width: "100%",
                    backgroundColor: "#fff",
                    paddingLeft: "34px",
                    paddingRight: "28px",
                    paddingTop: "0",
                    paddingBottom: "0",
                    lineHeight: "30px",
                    appearance: "none",
                    WebkitAppearance: "none",
                    MozAppearance: "none",
                    backgroundImage: "none",
                    backgroundRepeat: "no-repeat",
                    textIndent: "0px",
                    textAlign: "left",
                    overflow: "visible",
                  }}
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="custom">Last N Days</option>
                  <option value="dateRange">Custom Range</option>
                </select>
                <Icon 
                  icon="mdi:calendar-clock" 
                  style={{ 
                    position: "absolute", 
                    left: "10px", 
                    top: "50%", 
                    transform: "translateY(-50%)",
                    fontSize: "16px",
                    color: "#9CA3AF",
                    pointerEvents: "none",
                    zIndex: 2
                  }} 
                />
                <Icon 
                  icon="mdi:chevron-down" 
                  style={{ 
                    position: "absolute", 
                    right: "8px", 
                    top: "50%", 
                    transform: "translateY(-50%)",
                    fontSize: "16px",
                    color: "#6B7280",
                    pointerEvents: "none",
                    zIndex: 2
                  }} 
                />
              </div>
            </div>

            {/* Last N Days Input - Dropdown */}
            {(showCustomDatePicker || dateFilter === "custom") && (
              <div 
                className="position-absolute end-0 mt-1"
                style={{
                  zIndex: 1000,
                  minWidth: "180px",
                }}
              >
                <div className="card shadow-lg border radius-6 p-2">
                  <label className="form-label fw-semibold mb-1" style={{ fontSize: "11px", color: "#374151", marginBottom: "4px" }}>
                    Number of Days
                  </label>
                  <div className="position-relative">
                    <Icon 
                      icon="mdi:numeric" 
                      style={{ 
                        position: "absolute", 
                        left: "8px", 
                        top: "50%", 
                        transform: "translateY(-50%)",
                        fontSize: "14px",
                        color: "#9CA3AF",
                        zIndex: 1
                      }} 
                    />
                    <input
                      type="number"
                      className="form-control ps-4"
                      placeholder="Enter days"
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
                      style={{
                        borderRadius: "4px",
                        border: "1px solid #E5E7EB",
                        fontSize: "12px",
                        height: "32px",
                        padding: "4px 8px",
                      }}
                    />
                  </div>
                  {customDateRange && (
                    <small className="text-muted d-block mt-1" style={{ fontSize: "10px" }}>
                      Last {customDateRange} day{customDateRange !== 1 ? "s" : ""}
                    </small>
                  )}
                </div>
              </div>
            )}

            {/* Date Range Picker - Dropdown */}
            {(showDateRangePicker || dateFilter === "dateRange") && (
              <div 
                className="position-absolute end-0 mt-1"
                style={{
                  zIndex: 1000,
                  minWidth: "300px",
                }}
              >
                <div className="card shadow-lg border radius-6 p-2">
                  <label className="form-label fw-semibold mb-1" style={{ fontSize: "11px", color: "#374151", marginBottom: "4px" }}>
                    Date Range
                  </label>
                  <div className="d-flex gap-1 align-items-center">
                    <div className="position-relative flex-grow-1">
                      <Icon 
                        icon="mdi:calendar-start" 
                        style={{ 
                          position: "absolute", 
                          left: "8px", 
                          top: "50%", 
                          transform: "translateY(-50%)",
                          fontSize: "14px",
                          color: "#9CA3AF",
                          zIndex: 1
                        }} 
                      />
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
                        className="form-control ps-4"
                        dateFormat="MMM dd, yyyy"
                        style={{
                          borderRadius: "4px",
                          border: "1px solid #E5E7EB",
                          fontSize: "12px",
                          height: "32px",
                          width: "100%",
                          padding: "4px 8px",
                        }}
                      />
                    </div>
                    <Icon 
                      icon="mdi:arrow-right" 
                      style={{ fontSize: "16px", color: "#9CA3AF" }} 
                    />
                    <div className="position-relative flex-grow-1">
                      <Icon 
                        icon="mdi:calendar-end" 
                        style={{ 
                          position: "absolute", 
                          left: "8px", 
                          top: "50%", 
                          transform: "translateY(-50%)",
                          fontSize: "14px",
                          color: "#9CA3AF",
                          zIndex: 1
                        }} 
                      />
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
                        className="form-control ps-4"
                        dateFormat="MMM dd, yyyy"
                        style={{
                          borderRadius: "4px",
                          border: "1px solid #E5E7EB",
                          fontSize: "12px",
                          height: "32px",
                          width: "100%",
                          padding: "4px 8px",
                        }}
                      />
                    </div>
                  </div>
                  {dateRange?.startDate && dateRange?.endDate && (
                    <small className="text-muted d-block mt-1" style={{ fontSize: "10px" }}>
                      {moment(dateRange.startDate).format("MMM DD, YYYY")} - {moment(dateRange.endDate).format("MMM DD, YYYY")}
                    </small>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="row row-cols-xxxl-4 row-cols-lg-4 row-cols-md-2 row-cols-sm-2 row-cols-1 gy-3 gx-3">
        {statsCards.map((card) => {
          const CardWrapper = card.id === 3 ? Link : "div";
          const cardProps = card.id === 3 ? { href: "/plan-detail" } : {};
          return (
          <div key={card.id} className="col">
            <CardWrapper
              {...cardProps}
              className="text-decoration-none d-block h-100"
              style={card.id === 3 ? { color: "inherit" } : {}}
            >
            <div
              className="card h-100 border-0 shadow-sm radius-12 overflow-hidden position-relative"
              style={{
                background: "#fff",
                transition: "all 0.3s ease",
                cursor: card.id === 3 ? "pointer" : "default",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-8px)";
                e.currentTarget.style.boxShadow = "0 12px 24px rgba(0, 0, 0, 0.15)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.1)";
              }}
            >
              {/* Gradient Background */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: "4px",
                  background: card.gradient,
                }}
              />
              
              <div className="card-body p-12 p-sm-10 position-relative">
                <div className="d-flex align-items-start justify-content-between gap-2">
                  <div className="flex-grow-1">
                    <p
                      className="mb-1 fw-semibold"
                      style={{
                        fontSize: "11px",
                        color: "#6B7280",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        marginBottom: "4px",
                      }}
                    >
                      {card.title}
                    </p>
                    <h3
                      className="mb-0 fw-bold"
                      style={{
                        fontSize: "clamp(18px, 2.5vw, 22px)",
                        color: "#1F2937",
                        lineHeight: "1.2",
                      }}
                    >
                      {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                    </h3>
                  </div>
                  <div
                    style={{
                      width: "40px",
                      height: "40px",
                      borderRadius: "10px",
                      background: card.iconBg,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      transition: "all 0.3s ease",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = "scale(1.1) rotate(5deg)";
                      e.currentTarget.style.background = card.gradient;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = "scale(1) rotate(0deg)";
                      e.currentTarget.style.background = card.iconBg;
                    }}
                  >
                    <Icon
                      icon={card.icon}
                      style={{
                        fontSize: "20px",
                        color: card.bgColor,
                        transition: "all 0.3s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = "#fff";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = card.bgColor;
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
            </CardWrapper>
          </div>
        );
        })}

      </div>
    </div>
  );
};

export default UnitCountOne;
