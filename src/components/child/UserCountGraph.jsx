"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import { Icon } from "@iconify/react/dist/iconify.js";
import axiosInstance from "@/axiosInstance/axiosInstance";
import moment from "moment";
import Lottie from "lottie-react";
import { useApp } from "@/context/AppContext";

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
});

const UserCountGraph = ({ packageName }) => {
  const { appsReady } = useApp();
  const [timeType, setTimeType] = useState("day");
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [rocketAnimation, setRocketAnimation] = useState(null);
  const chartType = "bar"; // Fixed to bar chart only

  useEffect(() => {
    fetch("/assets/animations/rocket-logo.json")
      .then((res) => res.json())
      .then((data) => setRocketAnimation(data))
      .catch((err) => console.error("Error loading rocket animation:", err));
  }, []);

  const fetchUserCount = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const body = {
        type: timeType,
        ...(timeType === "day" && days ? { days } : {}),
        ...(packageName ? { packageName } : {}),
      };
      const response = await axiosInstance.post("admin/getUserCountByTime", body);

      if (response.data?.data) {
        setData(response.data.data);
      }
    } catch (err) {
      console.error("Error fetching user count:", err);
      setError("Failed to load user count data");
    } finally {
      setLoading(false);
    }
  }, [timeType, days, packageName]);

  useEffect(() => {
    // Skip until the AppContext has resolved the selected app — otherwise we
    // fire a request without `packageName` and then again with it.
    if (!appsReady) return;
    fetchUserCount();
  }, [fetchUserCount, appsReady]);

  // Format dates based on type
  const formatDate = (dateString, type) => {
    if (type === "year") {
      return dateString;
    } else if (type === "month") {
      return moment(dateString, "YYYY-MM").format("MMM YYYY");
    } else {
      return moment(dateString, "YYYY-MM-DD").format("DD MMM");
    }
  };

  // Colorful gradient colors array - defined outside useMemo
  const barColors = [
    "#487FFF", // Blue
    "#10B981", // Green
    "#F59E0B", // Amber
    "#EF4444", // Red
    "#8B5CF6", // Purple
    "#EC4899", // Pink
    "#06B6D4", // Cyan
    "#F97316", // Orange
    "#6366F1", // Indigo
    "#14B8A6", // Teal
    "#84CC16", // Lime
    "#F43F5E", // Rose
  ];

  // Prepare chart data
  const chartData = useMemo(() => {
    if (!data?.data || data.data.length === 0) {
      return {
        categories: [],
        series: [],
      };
    }

    const categories = data.data.map((item) => formatDate(item.date, data.type));
    const series = data.data.map((item) => item.userCount);

    return {
      categories,
      series,
    };
  }, [data]);

  // Chart options optimized for bar chart
  const chartOptions = useMemo(() => {
    const baseOptions = {
      chart: {
        height: 350,
        type: "bar",
        toolbar: {
          show: true,
          tools: {
            download: true,
            selection: false,
            zoom: true,
            zoomin: true,
            zoomout: true,
            pan: true,
            reset: true,
          },
        },
        zoom: {
          enabled: true,
          type: "x",
        },
        animations: {
          enabled: true,
          easing: "easeinout",
          speed: 800,
        },
      },
      colors: barColors,
      fill: {
        opacity: 1,
        type: "gradient",
        gradient: {
          shade: "light",
          type: "vertical",
          shadeIntensity: 0.6,
          gradientToColors: [
            "#6C5CE7", // Purple gradient
            "#059669", // Dark green gradient
            "#D97706", // Dark amber gradient
            "#DC2626", // Dark red gradient
            "#7C3AED", // Dark purple gradient
            "#DB2777", // Dark pink gradient
            "#0891B2", // Dark cyan gradient
            "#EA580C", // Dark orange gradient
            "#4F46E5", // Dark indigo gradient
            "#0D9488", // Dark teal gradient
            "#65A30D", // Dark lime gradient
            "#E11D48", // Dark rose gradient
          ],
          inverseColors: false,
          opacityFrom: 1,
          opacityTo: 0.85,
          stops: [0, 50, 100],
        },
      },
      dataLabels: {
        enabled: true,
        offsetY: -20,
        style: {
          fontSize: "12px",
          colors: ["#1F2937"],
          fontWeight: 600,
        },
        formatter: function (val) {
          return val.toLocaleString();
        },
      },
      stroke: {
        show: true,
        width: 0,
        colors: ["transparent"],
      },
      plotOptions: {
        bar: {
          borderRadius: 8,
          columnWidth: "60%",
          distributed: true,
          dataLabels: {
            position: "top",
          },
        },
      },
    markers: {
      size: 5,
      strokeWidth: 3,
      strokeColors: ["#487FFF"],
      fillColors: ["#fff"],
      hover: {
        size: 8,
      },
    },
    tooltip: {
      enabled: true,
      theme: "dark",
      style: {
        fontSize: "14px",
      },
      x: {
        show: true,
        formatter: function (val, opts) {
          return opts.w.globals.categoryLabels[val];
        },
      },
      y: {
        title: {
          formatter: function () {
            return "Users: ";
          },
        },
        formatter: function (val) {
          return val.toLocaleString();
        },
      },
      marker: {
        show: true,
      },
    },
    grid: {
      row: {
        colors: ["transparent", "transparent"],
        opacity: 0.5,
      },
      borderColor: "#E5E7EB",
      strokeDashArray: 3,
      xaxis: {
        lines: {
          show: true,
        },
      },
      yaxis: {
        lines: {
          show: true,
        },
      },
      padding: {
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
      },
    },
    xaxis: {
      categories: chartData.categories,
      labels: {
        style: {
          colors: "#6B7280",
          fontSize: "12px",
          fontWeight: 500,
        },
        rotate: -45,
        rotateAlways: false,
      },
      axisBorder: {
        show: false,
      },
      axisTicks: {
        show: false,
      },
    },
    yaxis: {
      labels: {
        style: {
          colors: "#6B7280",
          fontSize: "12px",
          fontWeight: 500,
        },
        formatter: function (value) {
          return value.toLocaleString();
        },
      },
      title: {
        text: "Number of Users",
        style: {
          color: "#6B7280",
          fontSize: "14px",
          fontWeight: 600,
        },
      },
    },
    legend: {
      show: false,
    },
    responsive: [
      {
        breakpoint: 768,
        options: {
          chart: {
            height: 300,
          },
          xaxis: {
            labels: {
              rotate: -45,
              rotateAlways: true,
            },
          },
        },
      },
    ],
  };
  
  return baseOptions;
  }, [chartData.categories, barColors]);

  const chartSeries = [
    {
      name: "New Users",
      data: chartData.series,
    },
  ];

  return (
    <div className="col-12">
      <div className="card h-100 radius-12 shadow-sm" style={{ border: "2px solid #E5E7EB", borderColor: "#D1D5DB" }}>
        <div
          className="card-header border-bottom bg-base py-16 px-24 px-sm-16"
          style={{
            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.05) 0%, rgba(108, 92, 231, 0.05) 100%)",
          }}
        >
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3">
              {rocketAnimation && (
                <div style={{ width: "120px", height: "120px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Lottie animationData={rocketAnimation} loop={true} />
                </div>
              )}
              <h6 className="text-lg mb-0 fw-semibold" style={{ color: "#1F2937", lineHeight: "1.5" }}>
                User Growth Analytics
              </h6>
            </div>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              {timeType === "day" && (
                <select
                  className="form-select form-select-sm bg-white"
                  style={{ width: "auto", minWidth: "100px" }}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                >
                  <option value={7}>Last 7 Days</option>
                  <option value={14}>Last 14 Days</option>
                  <option value={30}>Last 30 Days</option>
                  <option value={60}>Last 60 Days</option>
                  <option value={90}>Last 90 Days</option>
                </select>
              )}
              <select
                className="form-select form-select-sm bg-white"
                style={{ width: "auto", minWidth: "120px" }}
                value={timeType}
                onChange={(e) => {
                  setTimeType(e.target.value);
                  if (e.target.value !== "day") {
                    setDays(7);
                  }
                }}
              >
                <option value="day">Daily</option>
                <option value="month">Monthly</option>
                <option value="year">Yearly</option>
              </select>
            </div>
          </div>
          {data && (
            <div className="d-flex flex-wrap align-items-center gap-3 mt-3">
              <div>
                <h5 className="mb-0 fw-bold" style={{ color: "#487FFF" }}>
                  {data.totalUsers?.toLocaleString() || 0}
                </h5>
                <p className="mb-0 text-xs text-muted">Total Users</p>
              </div>
              <div className="vr" style={{ height: "40px" }}></div>
              <div>
                <p className="mb-0 text-sm text-muted">
                  <Icon icon="mdi:calendar-range" style={{ fontSize: "16px", marginRight: "4px" }} />
                  {moment(data.startDate).format("DD MMM YYYY")} - {moment(data.endDate).format("DD MMM YYYY")}
                </p>
              </div>
            </div>
          )}
        </div>
        <div className="card-body p-24 p-sm-16">
          {loading ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "350px" }}>
              <div className="text-center">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-3 text-muted">Loading user data...</p>
              </div>
            </div>
          ) : error ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "350px" }}>
              <div className="text-center">
                <Icon icon="mdi:alert-circle" style={{ fontSize: "48px", color: "#EF4444" }} />
                <p className="mt-3 text-danger">{error}</p>
                <button
                  className="btn btn-primary btn-sm mt-2"
                  onClick={fetchUserCount}
                >
                  <Icon icon="mdi:refresh" style={{ fontSize: "16px", marginRight: "4px" }} />
                  Retry
                </button>
              </div>
            </div>
          ) : chartData.series.length === 0 ? (
            <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "350px" }}>
              <div className="text-center">
                <Icon icon="mdi:chart-bar" style={{ fontSize: "48px", color: "#9CA3AF" }} />
                <p className="mt-3 text-muted">No data available for the selected period</p>
              </div>
            </div>
          ) : (
            <div style={{ width: "100%", overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
              <div style={{ minWidth: "100%", width: "max-content" }}>
                <ReactApexChart
                  options={chartOptions}
                  series={chartSeries}
                  type="bar"
                  height={350}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UserCountGraph;

