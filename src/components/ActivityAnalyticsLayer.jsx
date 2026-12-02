"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Icon } from "@iconify/react";
import axiosInstance from "@/axiosInstance/axiosInstance";
import useAppList from "@/hook/useAppList";
import { useApp } from "@/context/AppContext";
import moment from "moment";
import { getActivityCountForPlatform, sumActivityCount } from "@/lib/activityCounts";
import { buildVisibleActivityTypeConfig, collectActivityCountKeys } from "@/lib/activityTypes";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

const TOTAL_LINE_KEY = "total";
const TOTAL_LINE_COLOR = "#6366f1";

const LAST_N_DAYS_OPTIONS = [7, 14, 30];
const PLATFORM_OPTIONS = [
  { value: "all", label: "All platforms" },
  { value: "android", label: "Android" },
  { value: "ios", label: "iOS" },
];
const defaultEnd = moment();
const defaultStart = moment().subtract(29, "days");

const ActivityAnalyticsLayer = () => {
  const { selectedApp } = useApp();
  const { data: apps = [] } = useAppList();
  const allApps = Array.isArray(apps) ? apps : [];

  const [startDate, setStartDate] = useState(defaultStart.format("YYYY-MM-DD"));
  const [endDate, setEndDate] = useState(defaultEnd.format("YYYY-MM-DD"));
  const [lastNDays, setLastNDays] = useState(30); // 0 = custom range
  const [packageName, setPackageName] = useState(selectedApp?.packageName || "");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [data, setData] = useState({ activityCounts: [], activityTypes: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedLines, setSelectedLines] = useState([TOTAL_LINE_KEY]);
  const [chartHeight, setChartHeight] = useState(360);
  useEffect(() => {
    const onResize = () =>
      setChartHeight(
        typeof window !== "undefined" && window.innerWidth < 576 ? 260 : window.innerWidth < 768 ? 300 : 360
      );
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const fetchActivityCounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.append("startDate", startDate);
      params.append("endDate", endDate);
      if (packageName && packageName.trim()) params.append("packageName", packageName.trim());
      const res = await axiosInstance.get(`admin/dashboard/activityCounts?${params.toString()}`);
      const payload = res?.data?.data;
      setData({
        activityCounts: payload?.activityCounts ?? [],
        activityTypes: payload?.activityTypes ?? [],
        total: payload?.total ?? 0,
      });
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load activity counts");
      setData({ activityCounts: [], activityTypes: [], total: 0 });
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, packageName]);

  useEffect(() => {
    fetchActivityCounts();
  }, [fetchActivityCounts]);

  const applyLastNDays = (n) => {
    setLastNDays(n);
    const end = moment().format("YYYY-MM-DD");
    const start = moment().subtract(Math.max(1, n - 1), "days").format("YYYY-MM-DD");
    setStartDate(start);
    setEndDate(end);
  };

  useEffect(() => {
    const appPkg = selectedApp?.packageName ?? "";
    setPackageName((prev) => (appPkg !== prev ? appPkg : prev));
  }, [selectedApp?.packageName]);

  const scopedApp = useMemo(() => {
    if (!packageName) return selectedApp || null;
    return allApps.find((a) => a.packageName === packageName) || selectedApp || null;
  }, [allApps, packageName, selectedApp]);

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

  const activityKeys = useMemo(() => visibleTypeConfig.map((c) => c.key), [visibleTypeConfig]);

  useEffect(() => {
    setSelectedLines((prev) => {
      const next = prev.filter((k) => lineKeys.includes(k));
      const resolved = next.length ? next : [TOTAL_LINE_KEY];
      if (resolved.length === prev.length && resolved.every((key, index) => key === prev[index])) return prev;
      return resolved;
    });
  }, [lineKeySignature, lineKeys]);

  const totalsByType = useMemo(() => {
    const t = visibleTypeConfig.reduce((acc, c) => {
      acc[c.key] = 0;
      return acc;
    }, {});
    (data.activityCounts || []).forEach((row) => {
      const ac = getActivityCountForPlatform(row, platformFilter);
      visibleTypeConfig.forEach((c) => (t[c.key] += ac[c.key] || 0));
    });
    return t;
  }, [data.activityCounts, platformFilter, visibleTypeConfig]);

  const displayTotal = useMemo(
    () => (data.activityCounts || []).reduce((sum, row) => sum + sumActivityCount(getActivityCountForPlatform(row, platformFilter), activityKeys), 0),
    [data.activityCounts, platformFilter, activityKeys]
  );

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
      const ac = getActivityCountForPlatform(row, platformFilter);
      visibleTypeConfig.forEach((c) => (byDate[d][c.key] += ac[c.key] || 0));
    });
    const dates = Object.keys(byDate).sort();
    const typeSeries = visibleTypeConfig.map((c) => ({
      key: c.key,
      name: c.label,
      data: dates.map((d) => byDate[d][c.key] || 0),
      color: c.color,
    }));
    const totalData = dates.map((d) => {
      let s = 0;
      visibleTypeConfig.forEach((c) => (s += byDate[d][c.key] || 0));
      return s;
    });
    const allSeries = [
      { key: TOTAL_LINE_KEY, name: "Total", data: totalData, color: TOTAL_LINE_COLOR },
      ...typeSeries,
    ];
    return { categories: dates, allSeries };
  }, [data.activityCounts, platformFilter, visibleTypeConfig]);

  const visibleSeries = useMemo(() => {
    if (!selectedLines.length) return [];
    return chartByDate.allSeries.filter((s) => selectedLines.includes(s.key));
  }, [chartByDate.allSeries, selectedLines]);

  const toggleLine = (key) => {
    setSelectedLines((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };
  const selectAllLines = () => setSelectedLines([...lineKeys]);
  const isAllSelected = lineKeys.length === selectedLines.length;

  const donutSeries = useMemo(
    () => visibleTypeConfig.map((c) => totalsByType[c.key]),
    [totalsByType, visibleTypeConfig]
  );
  const donutLabels = useMemo(() => visibleTypeConfig.map((c) => c.label), [visibleTypeConfig]);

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
        animations: {
          enabled: false,
          animateGradually: { enabled: false },
          dynamicAnimation: { enabled: false },
        },
      },
      colors: visibleSeries.map((s) => s.color),
      stroke: {
        show: true,
        width: 2.5,
        curve: "smooth",
      },
      markers: {
        size: 4,
        strokeWidth: 2,
        hover: { sizeOffset: 0 },
      },
      states: {
        hover: { filter: { type: "none" } },
        active: { filter: { type: "none" } },
      },
      dataLabels: {
        enabled: true,
        enabledOnSeries: visibleSeries.map((_, idx) => idx),
        formatter: (val) => `${Math.round(Number(val) || 0)}`,
        offsetY: -8,
        style: {
          fontSize: "11px",
          fontWeight: 700,
          colors: ["#374151"],
        },
        background: { enabled: false },
      },
      xaxis: {
        categories: chartByDate.categories.map((d) => moment(d).format("DD MMM")),
        labels: { style: { colors: "#6B7280", fontSize: "11px" }, rotate: -45, maxHeight: 80 },
        crosshairs: {
          show: true,
          position: "back",
          stroke: { color: "#94A3B8", width: 1, dashArray: 3 },
        },
      },
      yaxis: {
        labels: { style: { colors: "#6B7280" } },
        title: { text: "Activity count" },
        min: 0,
      },
      legend: {
        position: "top",
        horizontalAlign: "right",
        fontSize: "12px",
        markers: { radius: 8 },
      },
      grid: {
        borderColor: "#E5E7EB",
        strokeDashArray: 3,
        xaxis: { lines: { show: false } },
        yaxis: { lines: { show: true } },
      },
      tooltip: {
        theme: "light",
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
    }),
    [chartByDate.categories, visibleSeries, chartHeight]
  );

  const donutOptions = useMemo(
    () => ({
      chart: { type: "donut", height: 280 },
      colors: visibleTypeConfig.map((c) => c.color),
      labels: donutLabels,
      legend: { position: "bottom", fontSize: "12px" },
      dataLabels: { enabled: true },
      plotOptions: {
        pie: {
          donut: { size: "65%", labels: { show: true, total: { show: true, label: "Total", formatter: () => displayTotal?.toLocaleString() } } },
        },
      },
    }),
    [donutLabels, displayTotal, visibleTypeConfig]
  );

  if (loading && !data.activityCounts?.length) {
    return (
      <div className="card border-0 shadow-sm radius-12">
        <div className="card-body p-5 text-center">
          <div className="spinner-border text-primary" role="status" />
          <p className="mt-3 text-muted mb-0">Loading activity analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="row g-4">
      {/* Compact top bar: App + Refresh only */}
      <div className="col-12">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <label className="form-label mb-0 text-muted small text-nowrap">App</label>
            <select
              className="form-select form-select-sm"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              style={{ minWidth: "140px" }}
            >
              {PLATFORM_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <select
              className="form-select form-select-sm"
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              style={{ minWidth: "180px", maxWidth: "280px" }}
            >
              <option value="">All apps</option>
              {allApps.map((app) => (
                <option key={app._id || app.packageName} value={app.packageName || ""}>
                  {app.name || app.packageName || "—"}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1" onClick={fetchActivityCounts} disabled={loading}>
              <Icon icon="mdi:refresh" style={{ fontSize: "16px" }} />
              Refresh
            </button>
          </div>
        </div>
        {error && (
          <div className="alert alert-danger mt-2 mb-0 py-2 d-flex align-items-center gap-2">
            <Icon icon="mdi:alert-circle" />
            {error}
          </div>
        )}
      </div>

      {/* Summary cards - compact row */}
      <div className="col-12">
        <div className="row g-2 g-md-3">
          <div className="col-6 col-md-4 col-lg-2">
            <div className="card border-0 shadow-sm h-100 overflow-hidden" style={{ borderRadius: "12px", background: "linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)" }}>
              <div className="card-body p-3 text-white">
                <div className="d-flex align-items-center justify-content-between">
                  <div>
                    <p className="mb-0 small opacity-90">Total</p>
                    <h5 className="mb-0 fw-bold">{displayTotal?.toLocaleString() ?? 0}</h5>
                  </div>
                  <Icon icon="mdi:chart-areaspline" style={{ fontSize: "1.75rem", opacity: 0.8 }} />
                </div>
              </div>
            </div>
          </div>
          {visibleTypeConfig.map((c) => (
            <div key={c.key} className="col-6 col-md-4 col-lg-2">
              <div className="card border shadow-sm h-100" style={{ borderRadius: "12px", borderColor: "#e2e8f0" }}>
                <div className="card-body p-2 p-md-3">
                  <div className="d-flex align-items-center gap-2">
                    <div className="rounded-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 36, height: 36, background: `${c.color}18` }}>
                      <Icon icon={c.icon} style={{ fontSize: "1.1rem", color: c.color }} />
                    </div>
                    <div className="min-w-0">
                      <p className="mb-0 small text-muted text-truncate">{c.label}</p>
                      <p className="mb-0 fw-bold" style={{ color: c.color, fontSize: "0.95rem" }}>{totalsByType[c.key]?.toLocaleString() ?? 0}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Line chart card - day selection inside chart header */}
      <div className="col-12 col-lg-8">
        <style>{`
          .activity-by-day-chart .activity-tooltip-wrap {
            min-width: 150px;
            background: #fff;
            border: 1px solid #e5e7eb;
            border-radius: 10px;
            box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
            overflow: hidden;
          }
          .activity-by-day-chart .activity-tooltip-date {
            font-size: 12px;
            font-weight: 700;
            color: #334155;
            background: #f8fafc;
            border-bottom: 1px solid #e5e7eb;
            padding: 6px 10px;
          }
          .activity-by-day-chart .activity-tooltip-row {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 6px 10px;
            white-space: nowrap;
            font-size: 12px;
            line-height: 1.2;
            color: #1e293b;
          }
          .activity-by-day-chart .activity-tooltip-dot {
            width: 10px;
            height: 10px;
            border-radius: 50%;
            flex-shrink: 0;
          }
          .activity-by-day-chart .activity-tooltip-name {
            color: #0f172a;
            font-weight: 600;
          }
          .activity-by-day-chart .activity-tooltip-value {
            margin-left: auto;
            color: #0f172a;
            font-weight: 700;
          }
        `}</style>
        <div className="card border-0 shadow-sm h-100 activity-by-day-chart" style={{ borderRadius: "16px", overflow: "hidden" }}>
          <div className="card-header bg-light border-0 py-3 px-3 px-md-4 d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-3">
            <div>
              <h6 className="mb-0 fw-bold text-dark">Activity by day</h6>
              <p className="mb-0 small text-muted mt-1">Toggle lines to compare types</p>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <span className="text-muted small text-nowrap">Range:</span>
              <select
                className="form-select form-select-sm"
                value={lastNDays}
                onChange={(e) => { const v = Number(e.target.value); if (v > 0) applyLastNDays(v); }}
                style={{ width: "auto", minWidth: "115px" }}
              >
                {LAST_N_DAYS_OPTIONS.map((n) => (
                  <option key={n} value={n}>Last {n} days</option>
                ))}
                <option value={0}>Custom</option>
              </select>
              {lastNDays === 0 && (
                <>
                  <input type="date" className="form-control form-control-sm" style={{ width: "130px" }} value={startDate} onChange={(e) => setStartDate(e.target.value)} max={endDate} />
                  <span className="text-muted">→</span>
                  <input type="date" className="form-control form-control-sm" style={{ width: "130px" }} value={endDate} onChange={(e) => setEndDate(e.target.value)} min={startDate} />
                </>
              )}
            </div>
          </div>
          <div className="card-body pt-0 px-3 px-md-4 pb-3 pb-md-4">
            {chartByDate.categories.length === 0 ? (
              <div className="text-center py-5 text-muted">
                <Icon icon="mdi:chart-line" style={{ fontSize: "2.5rem" }} />
                <p className="mt-2 mb-0 small">No data for this range</p>
              </div>
            ) : (
              <>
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
                        <span className="d-none d-md-inline">{s.name}</span>
                      </button>
                    );
                  })}
                </div>
                {visibleSeries.length === 0 ? (
                  <div className="text-center py-4 text-muted small">Select at least one line.</div>
                ) : (
                  <div className="w-100 overflow-hidden" style={{ minHeight: chartHeight }}>
                    <ReactApexChart options={lineChartOptions} series={visibleSeries} type="line" height={chartHeight} />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Donut */}
      <div className="col-12 col-lg-4">
        <div className="card border-0 shadow-sm h-100" style={{ borderRadius: "16px", overflow: "hidden" }}>
          <div className="card-header bg-light border-0 py-3 px-3 px-md-4">
            <h6 className="mb-0 fw-bold text-dark">Breakdown by type</h6>
          </div>
          <div className="card-body pt-0 px-3 px-md-4 pb-3">
            {displayTotal === 0 ? (
              <div className="text-center py-5 text-muted small">
                <Icon icon="mdi:chart-donut" style={{ fontSize: "2.5rem" }} />
                <p className="mt-2 mb-0">No data</p>
              </div>
            ) : (
              <ReactApexChart options={donutOptions} series={donutSeries} type="donut" height={280} />
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="col-12">
        <div className="card border-0 shadow-sm" style={{ borderRadius: "16px", overflow: "hidden" }}>
          <div className="card-header bg-light border-0 py-3 px-3 px-md-4">
            <h6 className="mb-0 fw-bold text-dark">Daily breakdown</h6>
            <p className="mb-0 small text-muted mt-1">Date & package-wise counts</p>
          </div>
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="fw-semibold">Date</th>
                    <th className="fw-semibold">Package</th>
                    <th className="fw-semibold">Platform</th>
                    {visibleTypeConfig.map((c) => (
                      <th key={c.key} className="fw-semibold text-center">
                        <span className="d-inline-flex align-items-center gap-1">
                          <Icon icon={c.icon} style={{ color: c.color, fontSize: "14px" }} />
                          {c.label}
                        </span>
                      </th>
                    ))}
                    <th className="fw-semibold text-center">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(!data.activityCounts || data.activityCounts.length === 0) ? (
                    <tr>
                      <td colSpan={3 + visibleTypeConfig.length + 1} className="text-center text-muted py-5">
                        No records for this range
                      </td>
                    </tr>
                  ) : (
                    data.activityCounts.flatMap((row, idx) => {
                      const platforms =
                        platformFilter === "all"
                          ? (row.platformActivityCounts?.length
                              ? row.platformActivityCounts
                              : [{ platform: "android", activityCount: row.activityCount || {} }, { platform: "ios", activityCount: {} }])
                          : [{ platform: platformFilter, activityCount: getActivityCountForPlatform(row, platformFilter) }];

                      return platforms.map((pRow, pIdx) => {
                        const ac = pRow.activityCount || {};
                        const rowTotal = visibleTypeConfig.reduce((s, c) => s + (ac[c.key] || 0), 0);
                        if (platformFilter === "all" && rowTotal === 0) return null;
                        return (
                          <tr key={`${row.date}-${row.packageName}-${idx}-${pRow.platform}-${pIdx}`}>
                            <td>{pIdx === 0 ? moment(row.date).format("DD MMM YYYY") : ""}</td>
                            <td>{pIdx === 0 ? <span className="badge bg-light text-dark">{row.packageName || "—"}</span> : ""}</td>
                            <td>
                              <span className={`badge ${pRow.platform === "ios" ? "bg-dark" : "bg-success-subtle text-success-emphasis"}`}>
                                {pRow.platform === "ios" ? "iOS" : "Android"}
                              </span>
                            </td>
                            {visibleTypeConfig.map((c) => (
                              <td key={c.key} className="text-center">
                                {(ac[c.key] || 0) > 0 ? <span className="badge rounded-pill" style={{ background: `${c.color}20`, color: c.color }}>{ac[c.key]}</span> : "—"}
                              </td>
                            ))}
                            <td className="text-center fw-semibold">{rowTotal}</td>
                          </tr>
                        );
                      }).filter(Boolean);
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActivityAnalyticsLayer;
