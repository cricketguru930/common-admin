"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Icon } from "@iconify/react";
import axiosInstance from "@/axiosInstance/axiosInstance";
import moment from "moment";
import { useApp } from "@/context/AppContext";
import { getActivityCountForPlatform } from "@/lib/activityCounts";
import { buildVisibleActivityTypeConfig, collectActivityCountKeys } from "@/lib/activityTypes";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

const TOTAL_LINE_KEY = "total";
const TOTAL_LINE_COLOR = "#6366f1";

const LAST_N_DAYS_OPTIONS = [7, 14, 30];
const PLATFORM_OPTIONS = [
  { value: "all", label: "All" },
  { value: "android", label: "Android" },
  { value: "ios", label: "iOS" },
];

/** When viewing a single user profile: show totals + creations, plans, earn (same API, `userId` query). */
const USER_ACTIVITY_DEFAULT_LINES = [
  TOTAL_LINE_KEY,
  "imageCreated",
  "promptImageCreated",
  "promptCreated",
  "videoCreated",
  "planPurchased",
  "planRenewed",
  "earnCredit",
  "levelComplete",
  "reward",
];

/**
 * `packageName` optional app scope. Pass `userId` for per-user series (dashboard line chart parity).
 * `embedded` renders without outer `col-12` grid column (e.g. inside a Modal).
 */
const ActivityLineChartWidget = ({ packageName, userId = null, embedded = false }) => {
  const { appsReady, apps = [], selectedApp } = useApp();
  const [days, setDays] = useState(7);
  const [platformFilter, setPlatformFilter] = useState("all");
  const [data, setData] = useState({ activityCounts: [], activityTypes: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedLines, setSelectedLines] = useState(() =>
    userId ? [...USER_ACTIVITY_DEFAULT_LINES] : [TOTAL_LINE_KEY]
  );
  const [chartHeight, setChartHeight] = useState(300);

  const scopedApp = useMemo(() => {
    if (packageName) {
      return apps.find((a) => a.packageName === packageName) || selectedApp || null;
    }
    return selectedApp || null;
  }, [apps, packageName, selectedApp]);

  const visibleTypeConfig = useMemo(() => {
    return buildVisibleActivityTypeConfig(scopedApp, [
      ...(data.activityTypes || []),
      ...collectActivityCountKeys(data.activityCounts),
    ]);
  }, [scopedApp, data.activityTypes, data.activityCounts]);

  const lineKeys = useMemo(
    () => [TOTAL_LINE_KEY, ...visibleTypeConfig.map((c) => c.key)],
    [visibleTypeConfig]
  );
  const lineKeySignature = lineKeys.join("\0");

  useEffect(() => {
    setSelectedLines((prev) => {
      const preferred = userId
        ? USER_ACTIVITY_DEFAULT_LINES.filter((k) => lineKeys.includes(k))
        : prev.filter((k) => lineKeys.includes(k));
      const next = preferred.length ? preferred : [TOTAL_LINE_KEY];
      if (next.length === prev.length && next.every((key, index) => key === prev[index])) return prev;
      return next;
    });
  }, [lineKeySignature, userId, lineKeys]);

  const fetchActivityCounts = useCallback(async () => {
    setLoading(true);
    try {
      const endDate = moment().format("YYYY-MM-DD");
      const startDate = moment().subtract(Math.max(1, days - 1), "days").format("YYYY-MM-DD");
      const params = new URLSearchParams();
      params.append("startDate", startDate);
      params.append("endDate", endDate);
      if (packageName && String(packageName).trim()) params.append("packageName", String(packageName).trim());
      if (userId && String(userId).trim()) params.append("userId", String(userId).trim());
      const res = await axiosInstance.get(`admin/dashboard/activityCounts?${params.toString()}`);
      const payload = res?.data?.data;
      setData({
        activityCounts: payload?.activityCounts ?? [],
        activityTypes: payload?.activityTypes ?? [],
        total: payload?.total ?? 0,
      });
    } catch {
      setData({ activityCounts: [], activityTypes: [], total: 0 });
    } finally {
      setLoading(false);
    }
  }, [packageName, days, userId]);

  useEffect(() => {
    // Skip until the AppContext has resolved the selected app — otherwise we
    // fire a request without `packageName` and then again with it.
    if (!appsReady) return;
    fetchActivityCounts();
  }, [fetchActivityCounts, appsReady]);

  useEffect(() => {
    const onResize = () => setChartHeight(typeof window !== "undefined" && window.innerWidth < 576 ? 260 : window.innerWidth < 768 ? 300 : 340);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const chartByDate = useMemo(() => {
    const list = data.activityCounts || [];
    const byDate = {};
    const emptyRow = () =>
      visibleTypeConfig.reduce((acc, c) => {
        acc[c.key] = 0;
        return acc;
      }, {});
    list.forEach((row) => {
      const d = row.date;
      if (!byDate[d]) byDate[d] = emptyRow();
      const ac = getActivityCountForPlatform(row, userId ? "all" : platformFilter);
      visibleTypeConfig.forEach((c) => (byDate[d][c.key] += ac[c.key] || 0));
    });
    const dates = Object.keys(byDate).sort();
    const typeSeries = visibleTypeConfig.map((c) => ({
      key: c.key,
      name: c.label,
      data: dates.map((d) => byDate[d][c.key] || 0),
      color: c.color,
    }));
    const totalData = dates.map((d) => visibleTypeConfig.reduce((s, c) => s + (byDate[d][c.key] || 0), 0));
    const allSeries = [
      { key: TOTAL_LINE_KEY, name: "Total", data: totalData, color: TOTAL_LINE_COLOR },
      ...typeSeries,
    ];
    return { categories: dates, allSeries };
  }, [data.activityCounts, platformFilter, userId, visibleTypeConfig]);

  const visibleSeries = useMemo(
    () => (selectedLines.length ? chartByDate.allSeries.filter((s) => selectedLines.includes(s.key)) : []),
    [chartByDate.allSeries, selectedLines]
  );

  const toggleLine = (key) => {
    setSelectedLines((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };
  const selectAllLines = () => setSelectedLines([...lineKeys]);
  const isAllSelected = lineKeys.length === selectedLines.length;

  const lineChartOptions = useMemo(
    () => ({
      chart: {
        type: "line",
        height: chartHeight,
        stacked: false,
        redrawOnWindowResize: false,
        redrawOnParentResize: false,
        toolbar: {
          show: true,
          tools: { download: true, selection: false, zoom: false, zoomin: false, zoomout: false, pan: false, reset: false },
        },
        zoom: { enabled: false },
        // Disable runtime animation to avoid hover flicker/blink.
        animations: {
          enabled: false,
          animateGradually: { enabled: false },
          dynamicAnimation: { enabled: false },
        },
      },
      colors: visibleSeries.map((s) => s.color),
      stroke: { show: true, width: 2.5, curve: "smooth" },
      markers: { size: 4, strokeWidth: 2, hover: { sizeOffset: 0 } },
      states: {
        hover: { filter: { type: "none" } },
        active: { filter: { type: "none" } },
      },
      dataLabels: {
        enabled: true,
        // Show labels for every currently visible line (supports multi-select).
        enabledOnSeries: visibleSeries.map((_, idx) => idx),
        formatter: (val) => `${Math.round(Number(val) || 0)}`,
        offsetY: -8,
        style: {
          fontSize: "11px",
          fontWeight: 700,
          colors: ["#374151"],
        },
        background: {
          enabled: false,
        },
      },
      xaxis: {
        categories: chartByDate.categories.map((d) => moment(d).format("DD MMM")),
        labels: { style: { colors: "#6B7280", fontSize: "10px" }, rotate: -45, maxHeight: 60 },
        crosshairs: {
          show: true,
          position: "back",
          stroke: { color: "#94A3B8", width: 1, dashArray: 3 },
        },
      },
      yaxis: {
        labels: { style: { colors: "#6B7280", fontSize: "11px" } },
        min: 0,
      },
      legend: { show: false },
      grid: {
        borderColor: "#E5E7EB",
        strokeDashArray: 3,
        xaxis: { lines: { show: false } },
        yaxis: { lines: { show: true } },
        padding: { left: 8, right: 8 },
      },
      tooltip: {
        theme: "light",
        // Show all selected series counts for hovered date.
        shared: true,
        intersect: false,
        followCursor: false,
        custom: ({ series, dataPointIndex, w }) => {
          const dateLabel = w?.globals?.labels?.[dataPointIndex] ?? "";
          const seriesNames = w?.globals?.seriesNames || [];
          const colors = w?.globals?.colors || [];
          const rows = seriesNames
            .map((name, idx) => {
              const raw = series?.[idx]?.[dataPointIndex];
              if (raw == null) return "";
              const value = Number(raw) || 0;
              const color = colors[idx] || "#6366f1";
              return `
                <div class="activity-tooltip-row">
                  <span class="activity-tooltip-dot" style="background:${color}"></span>
                  <span class="activity-tooltip-name">${name}:</span>
                  <span class="activity-tooltip-value">${value.toLocaleString()}</span>
                </div>
              `;
            })
            .join("");

          return `
            <div class="activity-tooltip-wrap">
              <div class="activity-tooltip-date">${dateLabel}</div>
              ${rows}
            </div>
          `;
        },
      },
      responsive: [
        { breakpoint: 576, options: { chart: { height: 260 }, xaxis: { labels: { fontSize: "9px" } } } },
        { breakpoint: 768, options: { chart: { height: 300 } } },
      ],
    }),
    [chartByDate.categories, visibleSeries, chartHeight]
  );

  const outerCls = embedded ? "w-100" : "col-12";

  if (loading) {
    return (
      <div className={outerCls}>
        <div className="card border-0 shadow-sm radius-12 h-100">
          <div className="card-body d-flex align-items-center justify-content-center py-5">
            <div className="spinner-border text-primary" role="status" />
            <span className="ms-2 text-muted">Loading activity...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={outerCls}>
      <style>{`
        .activity-line-chart .activity-tooltip-wrap {
          min-width: 150px;
          background: #fff;
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
          overflow: hidden;
        }
        .activity-line-chart .activity-tooltip-date {
          font-size: 12px;
          font-weight: 700;
          color: #334155;
          background: #f8fafc;
          border-bottom: 1px solid #e5e7eb;
          padding: 6px 10px;
        }
        .activity-line-chart .activity-tooltip-row {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 10px;
          white-space: nowrap;
          font-size: 12px;
          line-height: 1.2;
          color: #1e293b;
        }
        .activity-line-chart .activity-tooltip-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .activity-line-chart .activity-tooltip-name {
          color: #0f172a;
          font-weight: 600;
        }
        .activity-line-chart .activity-tooltip-value {
          margin-left: auto;
          color: #0f172a;
          font-weight: 700;
        }
      `}</style>
      <div className="card border-0 shadow-sm h-100 overflow-hidden activity-line-chart" style={{ borderRadius: "16px" }}>
        <div className="card-header bg-light border-0 py-3 px-3 px-md-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h6 className="mb-0 fw-bold text-dark">{userId ? "User activity" : "Activity"}</h6>
            <p className="mb-0 small text-muted mt-1">
              {userId
                ? "Same chart as dashboard — this user only · calendar days IST"
                : "Toggle lines to compare"}
            </p>
          </div>
          <div className="d-flex align-items-center gap-2">
            {!userId && (
              <select
                className="form-select form-select-sm"
                value={platformFilter}
                onChange={(e) => setPlatformFilter(e.target.value)}
                style={{ width: "auto", minWidth: "100px" }}
              >
                {PLATFORM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            )}
            <span className="text-muted small text-nowrap">Range:</span>
            <select
              className="form-select form-select-sm"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              style={{ width: "auto", minWidth: "115px" }}
            >
              {LAST_N_DAYS_OPTIONS.map((n) => (
                <option key={n} value={n}>Last {n} days</option>
              ))}
            </select>
          </div>
        </div>
        <div className="card-body pt-0 px-3 px-md-4 pb-3 pb-md-4">
          <div className="d-flex flex-wrap align-items-center gap-1 mb-3">
            <button type="button" className={`btn btn-sm rounded-pill ${isAllSelected ? "btn-primary" : "btn-outline-secondary"}`} onClick={selectAllLines}>All</button>
            {chartByDate.allSeries.map((s) => {
              const icon = s.key === TOTAL_LINE_KEY ? "mdi:chart-line" : visibleTypeConfig.find((c) => c.key === s.key)?.icon;
              return (
                <button
                  key={s.key}
                  type="button"
                  className={`btn btn-sm rounded-pill d-inline-flex align-items-center gap-1 ${selectedLines.includes(s.key) ? "" : "btn-outline-secondary"}`}
                  style={selectedLines.includes(s.key) ? { background: `${s.color}22`, color: s.color, borderColor: s.color } : {}}
                  onClick={() => toggleLine(s.key)}
                >
                  {icon && <Icon icon={icon} style={{ fontSize: "12px" }} />}
                  <span className="d-none d-sm-inline text-nowrap">{s.name}</span>
                </button>
              );
            })}
          </div>
          {chartByDate.categories.length === 0 ? (
            <div className="text-center py-5 text-muted small">
              <Icon icon="mdi:chart-line" style={{ fontSize: "2.5rem" }} />
              <p className="mt-2 mb-0">No activity data for this period</p>
            </div>
          ) : visibleSeries.length === 0 ? (
            <div className="text-center py-4 text-muted small">Select at least one line.</div>
          ) : (
            <div className="w-100 overflow-hidden" style={{ minHeight: chartHeight }}>
              <ReactApexChart options={lineChartOptions} series={visibleSeries} type="line" height={chartHeight} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ActivityLineChartWidget;
