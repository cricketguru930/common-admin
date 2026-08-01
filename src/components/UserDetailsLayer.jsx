"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Modal } from "react-bootstrap";
import { Icon } from "@iconify/react/dist/iconify.js";
import Lottie from "lottie-react";
import moment from "moment";
import useSWR from "swr";
import useUserDetail from "@/hook/useUserDetail";
import useUserImageList from "@/hook/useUserImageList";
import { useImageUrl } from "@/lib/imageUtils";
import { fetchActivities } from "@/services/activityApi";
import { useApp } from "@/context/AppContext";
import UserCreationsSection from "@/components/child/UserCreationsSection";
import UserNotificationsSection from "@/components/child/UserNotificationsSection";
import UserSourceActivityChart from "@/components/child/UserSourceActivityChart";
import ActivityLineChartWidget from "@/components/child/ActivityLineChartWidget";
import EditCreditPointsModel from "@/components/model/EditCreditPointsModel";
import EditDailyAdImageLimitModel from "@/components/model/EditDailyAdImageLimitModel";
import EditUserNameModel from "@/components/model/EditUserNameModel";
import SendNotificationModal from "@/components/model/SendNotificationModal";
import axiosInstance from "@/axiosInstance/axiosInstance";
import { deleteUsers } from "@/services/userApi";
import Swal from "sweetalert2";
import toast from "react-hot-toast";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

const LOG_TYPE = {
  userLogin: { label: "User Login", icon: "mdi:login", color: "#3B82F6" },
  userRegister: { label: "User Registered", icon: "mdi:account-plus", color: "#10B981" },
  imageCreated: { label: "Image Created", icon: "mdi:image-plus", color: "#A855F7" },
  promptImageCreated: { label: "Prompt Image Created", icon: "mdi:image-edit-outline", color: "#7C3AED" },
  promptCreated: { label: "Prompt Created", icon: "mdi:text-box-edit-outline", color: "#6366F1" },
  videoCreated: { label: "Video Created", icon: "mdi:video-plus-outline", color: "#0EA5E9" },
  planPurchased: { label: "Plan Purchased", icon: "mdi:cart-check", color: "#F59E0B" },
  planRenewed: { label: "Plan Renewed", icon: "mdi:refresh", color: "#EC4899" },
  earnCredit: { label: "Credits earned", icon: "mdi:wallet-giftcard", color: "#14B8A6" },
  levelComplete: { label: "Level Complete", icon: "mdi:trophy-variant", color: "#CA8A04" },
  reward: { label: "Reward", icon: "mdi:gift-outline", color: "#F43F5E" },
};
const getLogType = (t) => LOG_TYPE[t] || { label: t, icon: "mdi:circle-small", color: "#64748b" };

const TABS = [
  { id: "creation", label: "Creation", icon: "mdi:brush-variant" },
  { id: "activity", label: "Activity", icon: "mdi:history" },
  { id: "earn-history", label: "Earn history", icon: "mdi:wallet-giftcard", showCountKey: "earnHistory" },
  { id: "plans", label: "User Plans", icon: "mdi:credit-card-outline" },
  { id: "notifications", label: "Notifications", icon: "mdi:bell-outline" },
  { id: "analytics", label: "Analytics", icon: "mdi:chart-line" },
];

const IST_OFFSET = "+05:30";

/** @returns {null | { start: import('moment').Moment, end: import('moment').Moment }} */
function getEarnHistoryBounds(filter, rangeStart, rangeEnd) {
  if (filter === "all") return null;
  if (filter === "today") {
    const start = moment().utcOffset(IST_OFFSET).startOf("day");
    const end = moment().utcOffset(IST_OFFSET).endOf("day");
    return { start, end };
  }
  if (filter === "yesterday") {
    const d = moment().utcOffset(IST_OFFSET).subtract(1, "day");
    return { start: d.clone().startOf("day"), end: d.clone().endOf("day") };
  }
  if (filter === "range") {
    if (!rangeStart || !rangeEnd) return "__incomplete__";
    const a = moment(new Date(`${rangeStart}T00:00:00+05:30`));
    const b = moment(new Date(`${rangeEnd}T23:59:59.999+05:30`));
    if (!a.isValid() || !b.isValid()) return "__incomplete__";
    let startM = a;
    let endM = b;
    if (startM.isAfter(endM)) {
      startM = b;
      endM = a;
    }
    return { start: startM, end: endM };
  }
  return null;
}

function groupByDate(logs) {
  const groups = {};
  logs.forEach((a) => {
    const d = moment(a.createdAt).format("YYYY-MM-DD");
    if (!groups[d]) groups[d] = [];
    groups[d].push(a);
  });
  return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
}

const UserDetailsLayer = ({ userId, returnTo = "/users-list" }) => {
  const router = useRouter();
  const { selectedApp, appsReady } = useApp();
  const { user, isLoading: userLoading, mutate: mutateUser } = useUserDetail(userId);
  const { data: activityData, isLoading: logsLoading } = useSWR(
    userId ? ["user-activity", userId, selectedApp?.packageName] : null,
    () => fetchActivities({ createdBy: userId, packageName: selectedApp?.packageName, page: 1, limit: 100 }),
    { revalidateOnFocus: false }
  );
  const logs = activityData?.activities ?? [];
  const plans = [...(user?.planDetail ?? [])].reverse();
  const activityGroups = groupByDate(logs.slice(0, 80));

  const earnHistoryAll = user?.creditEarnHistory ?? [];
  const earnHistoryAllCount = earnHistoryAll.length;

  const [earnFilter, setEarnFilter] = React.useState("all");
  const [earnRangeStart, setEarnRangeStart] = React.useState("");
  const [earnRangeEnd, setEarnRangeEnd] = React.useState("");
  /** Sparkline window (IST calendar days); independent of list period filter below. */
  const [earnChartDays, setEarnChartDays] = React.useState(7);

  const earnHistoryBounds = React.useMemo(
    () => getEarnHistoryBounds(earnFilter, earnRangeStart, earnRangeEnd),
    [earnFilter, earnRangeStart, earnRangeEnd]
  );

  const earnHistoryFiltered = React.useMemo(() => {
    if (earnHistoryBounds === "__incomplete__") return [];
    if (!earnHistoryBounds) return earnHistoryAll;
    return earnHistoryAll.filter((row) => {
      if (!row?.at) return false;
      const t = moment(row.at);
      return t.isSameOrAfter(earnHistoryBounds.start) && t.isSameOrBefore(earnHistoryBounds.end);
    });
  }, [earnHistoryAll, earnHistoryBounds]);

  const earnHistoryStats = React.useMemo(() => {
    const list = earnHistoryFiltered;
    const total = list.reduce((s, r) => s + Math.max(0, Number(r?.amount ?? 0) || 0), 0);
    const UNKNOWN = "_unknown_";
    const byDate = {};
    list.forEach((row) => {
      const d = row?.at ? moment(row.at).format("YYYY-MM-DD") : UNKNOWN;
      if (!byDate[d]) byDate[d] = [];
      byDate[d].push(row);
    });
    const sortedDates = Object.entries(byDate)
      .sort(([a], [b]) => {
        if (a === UNKNOWN) return 1;
        if (b === UNKNOWN) return -1;
        return b.localeCompare(a);
      })
      .map(([dateStr, rows]) => [
        dateStr,
        [...rows].sort((x, y) => new Date(y?.at || 0) - new Date(x?.at || 0)),
      ]);
    return { total, count: list.length, sortedDates, unknownKey: UNKNOWN };
  }, [earnHistoryFiltered]);

  const earnFilterActive =
    earnHistoryBounds !== null && earnHistoryBounds !== "__incomplete__";
  const earnRangeIncomplete = earnHistoryBounds === "__incomplete__";
  const earnFilterLabel =
    earnFilter === "today"
      ? "Today (IST)"
      : earnFilter === "yesterday"
        ? "Yesterday (IST)"
        : earnFilter === "range" && earnRangeStart && earnRangeEnd
          ? `${earnRangeStart} → ${earnRangeEnd} (IST)`
        : earnFilter === "range"
          ? "Date range (IST)"
          : earnFilterActive
            ? "Filtered"
            : "All time";

  const earnChartBuckets = React.useMemo(() => {
    const n = Math.min(90, Math.max(7, Number(earnChartDays) || 7));
    const buckets = [];
    for (let i = n - 1; i >= 0; i--) {
      const day = moment().utcOffset(IST_OFFSET).startOf("day").subtract(i, "days");
      buckets.push({
        key: day.format("YYYY-MM-DD"),
        labelCat: n <= 14 ? day.format("ddd D") : day.format("D MMM"),
        count: 0,
      });
    }
    for (const row of earnHistoryAll) {
      if (!row?.at) continue;
      const k = moment(row.at).utcOffset(IST_OFFSET).format("YYYY-MM-DD");
      const b = buckets.find((x) => x.key === k);
      if (b) b.count += 1;
    }
    return buckets;
  }, [earnHistoryAll, earnChartDays]);

  const earnChartWindowTotal = React.useMemo(
    () => earnChartBuckets.reduce((sum, x) => sum + x.count, 0),
    [earnChartBuckets]
  );

  const earnChartSeries = React.useMemo(
    () => [{ name: "Earn events", data: earnChartBuckets.map((x) => x.count) }],
    [earnChartBuckets]
  );

  const earnChartOptions = React.useMemo(
    () => ({
      chart: {
        type: "line",
        height: 168,
        toolbar: { show: false },
        zoom: { enabled: false },
        animations: {
          enabled: false,
          animateGradually: { enabled: false },
          dynamicAnimation: { enabled: false },
        },
        fontFamily: "inherit",
      },
      colors: ["#14b8a6"],
      stroke: { width: 2.5, curve: "smooth" },
      markers: {
        size: earnChartBuckets.length <= 14 ? 4 : 3,
        strokeWidth: 2,
        strokeColors: "#14b8a6",
        colors: ["#fff"],
        hover: { sizeOffset: 1 },
      },
      states: {
        hover: { filter: { type: "none" } },
        active: { filter: { type: "none" } },
      },
      dataLabels: {
        enabled: true,
        formatter: (val) => {
          const n = Math.round(Number(val ?? 0));
          if (earnChartBuckets.length > 14 && n === 0) return "";
          return String(n);
        },
        offsetY: -10,
        style: {
          fontSize: "11px",
          fontWeight: 700,
          colors: ["#0f766e"],
        },
        background: {
          enabled: false,
        },
      },
      xaxis: {
        categories: earnChartBuckets.map((x) => x.labelCat),
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: {
          rotate: earnChartBuckets.length > 14 ? -45 : 0,
          rotateAlways: earnChartBuckets.length > 14,
          style: { fontSize: "11px", colors: "#64748b", fontWeight: 500 },
        },
      },
      yaxis: {
        min: 0,
        forceNiceScale: true,
        tickAmount: 4,
        labels: {
          style: { fontSize: "11px", colors: "#64748b" },
          formatter: (val) =>
            val == null || val === "" ? "" : String(Math.round(Number(val))),
        },
      },
      grid: {
        borderColor: "#eef2f6",
        strokeDashArray: 4,
        padding: { left: 4, right: 12, top: 22, bottom: 4 },
      },
      tooltip: {
        theme: "light",
        shared: false,
        intersect: true,
        y: {
          formatter: (val) =>
            `${val} event${Number(val) !== 1 ? "s" : ""} (IST day)`,
        },
      },
    }),
    [earnChartBuckets]
  );

  const [editCp, setEditCp] = React.useState({ open: false, creditPoints: 0, userName: "" });
  const [editUserName, setEditUserName] = React.useState({ open: false, name: "" });
  const [editDailyAdLimit, setEditDailyAdLimit] = React.useState({
    open: false,
    maxDailyAdImageLimit: null,
    userName: "",
  });
  const [activeTab, setActiveTab] = React.useState("creation");
  const [profileAvatarAnimation, setProfileAvatarAnimation] = React.useState(null);
  const [showVisitsPopover, setShowVisitsPopover] = React.useState(false);
  const [sendNotificationModalOpen, setSendNotificationModalOpen] = React.useState(false);
  const [deviceInfoPopupOpen, setDeviceInfoPopupOpen] = React.useState(false);

  const getImageUrl = useImageUrl();
  const { data: userImagesData } = useUserImageList(userId, 1, 1);
  const firstUserImage = (userImagesData?.User_data || [])[0];

  const formatTimestampToIST = (isoString) =>
    moment.utc(isoString).utcOffset("+05:30").format("DD MMM YYYY, hh:mm A");

  React.useEffect(() => {
    fetch("/assets/animations/profile-avatar.json")
      .then((res) => res.json())
      .then((data) => setProfileAvatarAnimation(data))
      .catch((err) => console.error("Error loading profile avatar:", err));
  }, []);

  React.useEffect(() => {
    if (!showVisitsPopover) return;
    const onDocClick = (e) => {
      if (!e.target.closest("[data-visits-tooltip-container]")) setShowVisitsPopover(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setShowVisitsPopover(false);
    };
    document.addEventListener("click", onDocClick, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onDocClick, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [showVisitsPopover]);

  const location = user?.deviceInfo?.location || user?.deviceInfo?.city || null;
  const appVisitsCount = (user?.appOpenTimestamps || []).length;
  const displayName = user?.name || user?.email || "User";
  const roleLabel = user?.packageName || "Member";

  const handleBlock = async () => {
    const isBlock = !user?.isBlock;
    const { value } = await Swal.fire({
      icon: "warning",
      title: isBlock ? "Block user?" : "Unblock user?",
      text: isBlock ? "They will not be able to use the app." : "They will be able to use the app again.",
      showCancelButton: true,
      confirmButtonColor: "#f43f5e",
      cancelButtonColor: "#64748b",
    });
    if (!value) return;
    try {
      await axiosInstance.put(`admin/updateUser/${user._id}`, { isBlock });
      toast.success(isBlock ? "User blocked" : "User unblocked");
      mutateUser();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to update");
    }
  };

  const handleDeleteUser = async (buttonElement) => {
    // Store original styles
    const originalBackground = buttonElement?.style?.background || "rgba(239,68,68,0.12)";
    const originalTransform = buttonElement?.style?.transform || "scale(1)";
    
    const { value } = await Swal.fire({
      icon: "warning",
      title: "Delete User?",
      html: `Are you sure you want to delete this user?<br/><span class="text-muted small">This action cannot be undone.</span>`,
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    // Reset button styles when dialog closes (whether confirmed or cancelled)
    if (buttonElement) {
      buttonElement.style.background = originalBackground;
      buttonElement.style.transform = originalTransform;
    }

    if (!value) return;

    try {
      await deleteUsers({
        userIds: [userId],
      });
      toast.success("User deleted successfully");
      router.push(returnTo);
    } catch (error) {
      console.error("Error deleting user:", error);
      toast.error(error?.response?.data?.message || "Failed to delete user");
    }
  };

  const formatDateGroup = (d) => {
    const m = moment(d);
    if (m.isSame(moment(), "day")) return "Today";
    if (m.isSame(moment().subtract(1, "day"), "day")) return "Yesterday";
    return m.format("DD MMM YYYY");
  };

  return (
    <div className="user-details-page">
      {/* Back + title */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div className="d-flex align-items-center gap-3">
          <button
            type="button"
            onClick={() => router.push(returnTo)}
            className="btn btn-light d-flex align-items-center gap-2 border-0"
            style={{
              borderRadius: "12px",
              padding: "10px 18px",
              fontSize: "0.9375rem",
              fontWeight: 500,
              background: "var(--base, #fff)",
              border: "1px solid #E5E7EB",
            }}
          >
            <Icon icon="mdi:arrow-left" style={{ fontSize: "20px" }} />
            Back
          </button>
          <div>
            <h5 className="mb-1 fw-bold" style={{ color: "#1F2937", fontSize: "1.25rem" }}>
              User Profile
            </h5>
            <p className="mb-0 small text-muted">View profile, plans, creations, and activity</p>
          </div>
        </div>
      </div>

      {/* Profile card: gradient border wrapper + cover + avatar + details + stats + tabs */}
      <div
        className="mb-4 rounded-3 overflow-hidden"
        style={{
          padding: "3px",
          background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 40%, #EC4899 70%, #10B981 100%)",
          boxShadow: "0 8px 32px rgba(72, 127, 255, 0.2)",
        }}
      >
        <div className="card border-0 shadow-sm h-100 overflow-hidden" style={{ borderRadius: "12px", background: "var(--base, #fff)" }}>
          {/* Cover / banner */}
          <div
            className="position-relative"
            style={{
              height: "140px",
              background: "linear-gradient(135deg, rgba(72, 127, 255, 0.14) 0%, rgba(139, 92, 246, 0.12) 50%, rgba(236, 72, 153, 0.08) 100%)",
              borderBottom: "1px solid rgba(72, 127, 255, 0.12)",
            }}
          >
            {/* Send Notification Icon - Top Right Corner of Banner */}
            <button
              type="button"
              onClick={() => setSendNotificationModalOpen(true)}
              className="position-absolute border-0 rounded-circle d-flex align-items-center justify-content-center"
              style={{
                top: "12px",
                right: "68px",
                width: "44px",
                height: "44px",
                background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)",
                boxShadow: "0 4px 16px rgba(72, 127, 255, 0.5)",
                cursor: "pointer",
                zIndex: 10,
                transition: "all 0.3s ease",
                color: "#fff",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "scale(1.1) rotate(5deg)";
                e.currentTarget.style.boxShadow = "0 6px 20px rgba(72, 127, 255, 0.6)";
                e.currentTarget.style.background = "linear-gradient(135deg, #5A8FFF 0%, #9B6CF6 100%)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "scale(1) rotate(0deg)";
                e.currentTarget.style.boxShadow = "0 4px 16px rgba(72, 127, 255, 0.5)";
                e.currentTarget.style.background = "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)";
              }}
              title="Send Notification"
            >
              <Icon icon="mdi:bell-ring-outline" style={{ fontSize: "22px" }} />
            </button>
            {/* Delete User Icon - Top Right Corner of Banner */}
            <button
              type="button"
              onClick={(e) => handleDeleteUser(e.currentTarget)}
              className="position-absolute border-0 rounded-circle d-flex align-items-center justify-content-center"
              style={{
                top: "12px",
                right: "12px",
                width: "44px",
                height: "44px",
                background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                boxShadow: "0 4px 16px rgba(239, 68, 68, 0.5)",
                cursor: "pointer",
                zIndex: 10,
                transition: "all 0.3s ease",
                color: "#fff",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "scale(1.1) rotate(-5deg)";
                e.currentTarget.style.boxShadow = "0 6px 20px rgba(239, 68, 68, 0.6)";
                e.currentTarget.style.background = "linear-gradient(135deg, #f87171 0%, #ef4444 100%)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "scale(1) rotate(0deg)";
                e.currentTarget.style.boxShadow = "0 4px 16px rgba(239, 68, 68, 0.5)";
                e.currentTarget.style.background = "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)";
              }}
              onBlur={(e) => {
                e.currentTarget.style.transform = "scale(1) rotate(0deg)";
                e.currentTarget.style.boxShadow = "0 4px 16px rgba(239, 68, 68, 0.5)";
                e.currentTarget.style.background = "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)";
              }}
              title="Delete User"
            >
              <Icon icon="mdi:delete-outline" style={{ fontSize: "22px" }} />
            </button>
          </div>

          {/* Avatar: Lottie profile-avatar.json, centered, overlapping cover */}
          <div className="d-flex justify-content-center" style={{ marginTop: "-52px", position: "relative", zIndex: 2 }}>
            <div
              className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 overflow-hidden"
              style={{
                width: 104,
                height: 104,
                background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                border: "4px solid var(--base, #fff)",
                boxShadow: "0 4px 16px rgba(72, 127, 255, 0.35)",
              }}
            >
              {userLoading ? (
                <div className="spinner-border spinner-border-sm text-white" />
              ) : firstUserImage?.userImage ? (
                <img
                  src={getImageUrl(firstUserImage.userImage)}
                  alt=""
                  className="w-100 h-100 object-fit-cover"
                />
              ) : profileAvatarAnimation ? (
                <Lottie animationData={profileAvatarAnimation} loop style={{ width: "100%", height: "100%" }} />
              ) : (
                <Icon icon="mdi:account" style={{ fontSize: "48px", color: "#fff" }} />
              )}
            </div>
          </div>

        {/* Name, role, status, location, User ID */}
        <div className="text-center px-3 pb-2">
          <div className="d-flex align-items-center justify-content-center gap-2 mb-1">
            <h4 className="mb-0 fw-bold" style={{ fontSize: "1.5rem", color: "#1F2937" }}>
              {userLoading ? "Loading…" : displayName}
            </h4>
            {!userLoading && user && (
              <button
                type="button"
                className="btn btn-sm p-1 border-0 rounded-circle d-inline-flex align-items-center justify-content-center"
                title="Edit username"
                onClick={() => setEditUserName({ open: true, name: user?.name ?? "" })}
                style={{
                  width: 32,
                  height: 32,
                  background: "rgba(99, 102, 241, 0.12)",
                  color: "#6366f1",
                }}
              >
                <Icon icon="mdi:pencil-outline" style={{ fontSize: 18 }} />
              </button>
            )}
          </div>
          {!userLoading && user?.name?.trim() && user?.email && (
            <p className="mb-1 small text-muted">{user.email}</p>
          )}
          <p className="mb-2 small text-muted" style={{ fontSize: "0.9375rem" }}>
            {roleLabel}
          </p>
          <div className="d-flex flex-wrap align-items-center justify-content-center gap-2 mb-2">
            <button
              type="button"
              onClick={handleBlock}
              className="d-inline-flex align-items-center gap-1 px-2 py-1 rounded-pill border-0"
              style={{
                background: user?.isBlock ? "rgba(239,68,68,0.12)" : "rgba(16,185,129,0.12)",
                color: user?.isBlock ? "#b91c1c" : "#047857",
                fontWeight: 600,
                fontSize: "0.75rem",
                cursor: "pointer",
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: user?.isBlock ? "#b91c1c" : "#047857" }} />
              {user?.isBlock ? "Blocked" : "Active"}
            </button>
            {location && (
              <span className="d-inline-flex align-items-center gap-1 small text-muted">
                <Icon icon="mdi:map-marker" style={{ fontSize: "14px" }} />
                {location}
              </span>
            )}
            {!userLoading && user && (
              <span
                className="d-inline-flex align-items-center gap-1 px-2 py-1 rounded-pill small"
                style={{
                  fontWeight: 600,
                  fontSize: "0.75rem",
                  background: user.notificationPermission ? "rgba(16, 185, 129, 0.12)" : "rgba(107, 114, 128, 0.15)",
                  color: user.notificationPermission ? "#047857" : "#6B7280",
                }}
                title={user.notificationPermission ? "User has allowed push notifications" : "User has not allowed push notifications"}
              >
                <Icon icon={user.notificationPermission ? "mdi:bell-check" : "mdi:bell-off"} style={{ fontSize: "14px" }} />
                Notifications {user.notificationPermission ? "allowed" : "not allowed"}
              </span>
            )}
          </div>
          <p className="mb-0 small text-muted d-flex align-items-center justify-content-center gap-1" style={{ fontSize: "0.8125rem" }}>
            <Icon icon="mdi:key-outline" style={{ fontSize: "14px" }} />
            User ID: {userId}
          </p>
        </div>

        {/* Overview details: Location, Package, Joined — colorful icons (Name/Email removed) */}
        {!userLoading && user && (
          <div
            className="px-3 pb-4"
            style={{ borderBottom: "1px solid #F3F4F6" }}
          >
            <div className="row g-2">
              {[
                { label: "Location", value: location || "—", icon: "mdi:map-marker", color: "#10B981", bg: "rgba(16, 185, 129, 0.12)" },
                { label: "Package", value: user.packageName || "—", icon: "mdi:package-variant", color: "#8B5CF6", bg: "rgba(139, 92, 246, 0.12)" },
                { label: "Joined", value: user.createdAt ? moment(user.createdAt).format("DD MMM YYYY, hh:mm A") : "—", icon: "mdi:calendar", color: "#F59E0B", bg: "rgba(245, 158, 11, 0.12)" },
              ].map(({ label, value, icon, color, bg }) => (
                <div key={label} className="col-12 col-sm-6 col-lg-4">
                  <div
                    className="p-2 rounded-3 d-flex align-items-center gap-2"
                    style={{ background: "#F9FAFB", border: `1px solid ${color}40` }}
                  >
                    <div className="d-flex align-items-center justify-content-center rounded-2 flex-shrink-0" style={{ width: 34, height: 34, background: bg }}>
                      <Icon icon={icon} style={{ fontSize: "18px", color }} />
                    </div>
                    <div className="min-w-0">
                      <span className="d-block" style={{ fontSize: "0.6875rem", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</span>
                      <span className="fw-medium" style={{ fontSize: "0.875rem", color: "#1F2937" }}>{value}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stats: Images, Credits, Visits — colorful icons */}
        <div
          className="d-flex flex-wrap justify-content-center gap-4 gap-md-5 py-4 px-3"
          style={{ borderTop: "1px solid #F3F4F6", borderBottom: "1px solid #F3F4F6" }}
        >
          {[
            { label: "Images", value: user?.creationCount?.image ?? 0, icon: "mdi:image-multiple", color: "#A855F7", bg: "rgba(168, 85, 247, 0.14)" },
            { label: "Prompt Images", value: user?.creationCount?.promptImage ?? 0, icon: "mdi:image-edit-outline", color: "#7C3AED", bg: "rgba(124, 58, 237, 0.14)" },
            { label: "Prompts", value: user?.creationCount?.promptCreated ?? 0, icon: "mdi:text-box-edit-outline", color: "#6366F1", bg: "rgba(99, 102, 241, 0.14)" },
            {
              label: "Credits",
              value: user?.creditPoints ?? 0,
              icon: "mdi:star",
              color: "#F59E0B",
              bg: "rgba(245, 158, 11, 0.14)",
              onEdit: () => setEditCp({ open: true, creditPoints: user?.creditPoints ?? 0, userName: displayName }),
            },
            {
              label: "Max Daily Ad",
              value:
                user?.maxDailyAdImageLimit === null || user?.maxDailyAdImageLimit === undefined
                  ? "No limit"
                  : user.maxDailyAdImageLimit,
              icon: "mdi:image-lock-outline",
              iconSize: 24,
              color: "#EC4899",
              bg: "rgba(236, 72, 153, 0.14)",
              onEdit: () =>
                setEditDailyAdLimit({
                  open: true,
                  maxDailyAdImageLimit:
                    user?.maxDailyAdImageLimit === undefined ? null : user.maxDailyAdImageLimit,
                  userName: displayName,
                }),
            },
            { label: "Visits", value: appVisitsCount, icon: "mdi:cellphone", color: "#3B82F6", bg: "rgba(59, 130, 246, 0.14)" },
          ].map(({ label, value, icon, iconSize, color, bg, onEdit }) => {
            const hasVisits = label === "Visits" && (user?.appOpenTimestamps || []).length > 0;
            return (
              <div key={label} className="d-flex flex-column align-items-center">
                {hasVisits ? (
                  <div
                    data-visits-tooltip-container
                    style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "center" }}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setShowVisitsPopover((v) => !v)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setShowVisitsPopover((v) => !v);
                        }
                      }}
                      title="Click to view visit history"
                      style={{
                        cursor: "pointer",
                        display: "inline-flex",
                        flexDirection: "column",
                        alignItems: "center",
                        outline: "none",
                      }}
                    >
                      <div className="d-flex align-items-center justify-content-center rounded-3 mb-2" style={{ width: 46, height: 46, background: bg, border: `1px solid ${color}50` }}>
                        <Icon icon={icon} style={{ fontSize: "22px", color }} />
                      </div>
                      <span className="fw-bold" style={{ fontSize: "1.25rem", color: "#1F2937" }}>{value}</span>
                    </div>
                    {showVisitsPopover && (
                      <div
                        style={{
                          position: "absolute",
                          bottom: "100%",
                          left: "50%",
                          transform: "translateX(-50%)",
                          marginBottom: "8px",
                          zIndex: 1050,
                          minWidth: "220px",
                          maxWidth: "280px",
                          maxHeight: "240px",
                          overflowY: "auto",
                          padding: "10px 12px",
                          background: "#fff",
                          borderRadius: "8px",
                          boxShadow: "0 4px 16px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.08)",
                          border: "1px solid #E5E7EB",
                          fontSize: "13px",
                          color: "#374151",
                          lineHeight: 1.5,
                        }}
                      >
                        <div
                          style={{
                            fontWeight: "600",
                            marginBottom: "8px",
                            paddingBottom: "6px",
                            borderBottom: "1px solid #E5E7EB",
                            color: "#1F2937",
                            fontSize: "12px",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                          }}
                        >
                          Visit history (IST)
                        </div>
                        {[...(user?.appOpenTimestamps || [])]
                          .reverse()
                          .map((ts, i) => (
                            <div key={i} style={{ padding: "4px 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {formatTimestampToIST(ts)}
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="d-flex align-items-center justify-content-center rounded-3 mb-2" style={{ width: 46, height: 46, background: bg, border: `1px solid ${color}50` }}>
                      <Icon icon={icon} style={{ fontSize: `${iconSize || 22}px`, color }} />
                    </div>
                    <span className="fw-bold" style={{ fontSize: "1.25rem", color: "#1F2937" }}>{value}</span>
                  </>
                )}
                <div className="d-flex align-items-center gap-1">
                  <span className="small text-muted">{label}</span>
                  {onEdit && !userLoading && user && (
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-decoration-none"
                      style={{ color: "#F59E0B", fontSize: "0.75rem", fontWeight: 600 }}
                      onClick={onEdit}
                    >
                      Edit
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {/* Device info — beside Visits, opens popup */}
          {!userLoading && user?.deviceInfo && (
            <div className="d-flex flex-column align-items-center">
              <button
                type="button"
                onClick={() => setDeviceInfoPopupOpen(true)}
                className="d-flex flex-column align-items-center border-0 bg-transparent p-0"
                style={{ cursor: "pointer" }}
                title="View device info"
              >
                <div
                  className="d-flex align-items-center justify-content-center rounded-3 mb-2"
                  style={{
                    width: 46,
                    height: 46,
                    background: "rgba(72, 127, 255, 0.14)",
                    border: "1px solid rgba(72, 127, 255, 0.5)",
                  }}
                >
                  <Icon icon="mdi:cellphone-information" style={{ fontSize: "22px", color: "#487FFF" }} />
                </div>
              </button>
              <span className="small text-muted">Device info</span>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Tabs: outside profile card, between profile and content */}
      <div
        className="d-flex flex-wrap align-items-center justify-content-start gap-1 px-4 py-3 mb-3"
        style={{
          background: "#F9FAFB",
          border: "1px solid #E5E7EB",
          borderRadius: "12px",
        }}
      >
        {TABS.map(({ id, label, icon, showCountKey }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className="btn btn-link text-decoration-none d-flex align-items-center gap-2 border-0 py-3 px-3"
            style={{
              fontWeight: 600,
              fontSize: "0.9375rem",
              color: activeTab === id ? "#487FFF" : "#6B7280",
              borderBottom: activeTab === id ? "2px solid #487FFF" : "2px solid transparent",
              marginBottom: "-2px",
              borderRadius: 0,
              background: "none",
            }}
          >
            <Icon icon={icon} style={{ fontSize: "18px" }} />
            {label}
            {showCountKey === "earnHistory" && !userLoading && (
              <span
                className="rounded-pill px-2 py-0"
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  background: activeTab === id ? "rgba(72, 127, 255, 0.15)" : "rgba(107, 114, 128, 0.12)",
                  color: activeTab === id ? "#487FFF" : "#6B7280",
                  lineHeight: 1.4,
                }}
              >
                {earnHistoryAllCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content card */}
      <div
        className="card radius-12 border-0 shadow-sm overflow-hidden"
        style={{
          background: "var(--base, #fff)",
          border: "1px solid #E5E7EB",
        }}
      >
        <div className="p-4 p-lg-5">

          {/* ——— User Plans ——— */}
          {activeTab === "plans" && (
            userLoading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status" />
                <p className="mt-2 mb-0 text-muted small">Loading…</p>
              </div>
            ) : plans.length === 0 ? (
              <div className="text-center py-5">
                <div className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 72, height: 72, background: "#F3F4F6" }}>
                  <Icon icon="mdi:credit-card-off-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
                </div>
                <p className="mb-0 text-muted fw-medium">No plans yet</p>
                <p className="mb-0 small text-muted mt-1">Plans will appear here when the user subscribes.</p>
              </div>
            ) : (
              <div className="table-responsive rounded-3" style={{ border: "1px solid #E5E7EB", overflow: "hidden" }}>
                <table
                  className="table align-middle mb-0 table-borderless"
                  style={{
                    fontSize: "0.9375rem",
                    tableLayout: "fixed",
                    width: "100%",
                    borderCollapse: "collapse",
                  }}
                >
                  <colgroup>
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "10%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "10%" }} />
                    <col style={{ width: "18%" }} />
                    <col style={{ width: "19%" }} />
                    <col style={{ width: "19%" }} />
                  </colgroup>
                  <thead>
                    <tr style={{ background: "linear-gradient(135deg, rgba(72, 127, 255, 0.08) 0%, rgba(108, 92, 231, 0.08) 100%)", borderBottom: "2px solid #E5E7EB" }}>
                      <th className="py-3 px-3 fw-semibold text-start" style={{ fontSize: "13px", color: "#374151", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        <span className="d-inline-flex align-items-center gap-2"><Icon icon="mdi:package-variant" style={{ fontSize: "16px" }} />Plan</span>
                      </th>
                      <th className="py-3 px-3 fw-semibold text-start" style={{ fontSize: "13px", color: "#374151", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        <span className="d-inline-flex align-items-center gap-2"><Icon icon="mdi:alpha-c-circle" style={{ fontSize: "16px" }} />Currency</span>
                      </th>
                      <th className="py-3 px-3 fw-semibold text-start" style={{ fontSize: "13px", color: "#374151", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        <span className="d-inline-flex align-items-center gap-2"><Icon icon="mdi:currency-usd" style={{ fontSize: "16px" }} />Price</span>
                      </th>
                      <th className="py-3 px-3 fw-semibold text-center" style={{ fontSize: "13px", color: "#374151", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        <span className="d-inline-flex align-items-center justify-content-center gap-2"><Icon icon="mdi:star" style={{ fontSize: "16px" }} />Credits</span>
                      </th>
                      <th className="py-3 px-3 fw-semibold text-start" style={{ fontSize: "13px", color: "#374151", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        <span className="d-inline-flex align-items-center gap-2"><Icon icon="mdi:calendar-check" style={{ fontSize: "16px" }} />Purchase</span>
                      </th>
                      <th className="py-3 px-3 fw-semibold text-start" style={{ fontSize: "13px", color: "#374151", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        <span className="d-inline-flex align-items-center gap-2"><Icon icon="mdi:calendar" style={{ fontSize: "16px" }} />Start</span>
                      </th>
                      <th className="py-3 px-3 fw-semibold text-start" style={{ fontSize: "13px", color: "#374151", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        <span className="d-inline-flex align-items-center gap-2"><Icon icon="mdi:calendar-clock" style={{ fontSize: "16px" }} />End</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {plans.map((p, i) => {
                      const isTopup = (p.planType || "").toLowerCase() === "topup";
                      const priceDisplay = p.priceString != null && p.priceString !== "" ? p.priceString : (p.planPrice != null ? `$${Number(p.planPrice).toFixed(2)}` : "—");
                      return (
                        <tr
                          key={p._id || i}
                          style={{
                            borderBottom: i < plans.length - 1 ? "1px solid #F3F4F6" : "none",
                            background: i % 2 === 0 ? "transparent" : "rgba(249,250,251,0.8)",
                          }}
                        >
                          <td className="py-3 px-3 fw-medium text-start">{p.planType || "—"}</td>
                          <td className="py-3 px-3 text-start">{p.currencyCode || "—"}</td>
                          <td className="py-3 px-3 text-start">{priceDisplay}</td>
                          <td className="py-3 px-3 text-center">{p.creditPoints ?? "—"}</td>
                          <td className="py-3 px-3 text-muted text-start" style={{ fontSize: "0.875rem" }}>
                            {isTopup ? (p.purchaseDate ? moment(p.purchaseDate).format("DD MMM YYYY, hh:mm A") : "—") : "—"}
                          </td>
                          <td className="py-3 px-3 text-muted text-start" style={{ fontSize: "0.875rem" }}>
                            {!isTopup ? (p.startDate ? moment(p.startDate).format("DD MMM YYYY, hh:mm A") : "—") : "—"}
                          </td>
                          <td className="py-3 px-3 text-muted text-start" style={{ fontSize: "0.875rem" }}>
                            {!isTopup ? (p.endDate ? moment(p.endDate).format("DD MMM YYYY, hh:mm A") : "—") : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          )}

          {/* ——— Images ——— */}
          {activeTab === "creation" && (
            <UserCreationsSection userId={userId} packageName={selectedApp?.packageName} />
          )}

          {/* ——— Activity (timeline) ——— */}
          {activeTab === "activity" && (
            logsLoading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status" />
                <p className="mt-2 mb-0 text-muted small">Loading activity…</p>
              </div>
            ) : logs.length === 0 ? (
              <div className="text-center py-5">
                <div className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 72, height: 72, background: "#F3F4F6" }}>
                  <Icon icon="mdi:timeline-clock-outline" style={{ fontSize: "32px", color: "#9CA3AF" }} />
                </div>
                <p className="mb-0 text-muted fw-medium">No activity yet</p>
                <p className="mb-0 small text-muted mt-1">User actions will appear here.</p>
              </div>
            ) : (
              <div className="activity-timeline" style={{ position: "relative" }}>
                {activityGroups.map(([dateStr, items]) => (
                  <div key={dateStr} className="mb-4">
                    <div className="mb-3 fw-semibold small text-muted" style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                      {formatDateGroup(dateStr)}
                    </div>
                    <div style={{ position: "relative", paddingLeft: 28 }}>
                      <div
                        className="position-absolute top-0 bottom-0"
                        style={{ left: 11, width: 2, background: "#E5E7EB", borderRadius: 1 }}
                      />
                      {items.map((a, i) => {
                        const lt = getLogType(a.type);
                        return (
                          <div key={a._id || `${dateStr}-${i}`} className="d-flex align-items-start gap-3 mb-3">
                            <div
                              className="d-flex align-items-center justify-content-center flex-shrink-0 rounded-circle position-relative"
                              style={{
                                width: 24,
                                height: 24,
                                background: "var(--base, #fff)",
                                border: `2px solid ${lt.color}`,
                                boxShadow: "0 0 0 2px var(--base, #fff)",
                                marginLeft: -28,
                              }}
                            >
                              <Icon icon={lt.icon} style={{ fontSize: "12px", color: lt.color }} />
                            </div>
                            <div
                              className="flex-grow-1 p-3 rounded-3"
                              style={{ background: "#F9FAFB", border: "1px solid #E5E7EB" }}
                            >
                              <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                <span className="fw-semibold" style={{ fontSize: "0.9375rem", color: "#1F2937" }}>{lt.label}</span>
                                <span className="small text-muted">{moment(a.createdAt).format("hh:mm A")}</span>
                              </div>
                              {a.typeDetail && (a.type === "planPurchased" || a.type === "planRenewed") && (
                                <p className="mb-0 small text-muted">
                                  {a.typeDetail.planType} {a.typeDetail.price != null && `· $${Number(a.typeDetail.price).toFixed(2)}`} {a.typeDetail.creditPoints != null && `· ${a.typeDetail.creditPoints} credits`}
                                </p>
                              )}
                              {a.typeDetail && (a.type === "imageCreated" || a.type === "videoCreated" || a.type === "promptImageCreated") && (
                                <p className="mb-0 small text-muted">
                                  Task: {a.typeDetail.taskId} · {a.typeDetail.usedCreditPoints ?? 0} credits
                                  {a.typeDetail.prompt ? ` · ${String(a.typeDetail.prompt).slice(0, 80)}${String(a.typeDetail.prompt).length > 80 ? "…" : ""}` : ""}
                                </p>
                              )}
                              {a.type === "promptCreated" && (
                                <p className="mb-0 small text-muted">User created or selected a prompt</p>
                              )}
                              {a.type === "earnCredit" && (
                                <p className="mb-0 small text-muted">
                                  +{Number(a.typeDetail?.creditEarnedAmount ?? a.creditEarnedAmount ?? 0).toLocaleString()} credits
                                </p>
                              )}
                              {a.type === "levelComplete" && (
                                <p className="mb-0 small text-muted">
                                  Level {a.typeDetail?.levelNumber ?? a.levelNumber ?? "—"}
                                  {(a.status === "replay" || a.typeDetail?.status === "replay")
                                    ? " · replay (level not updated)"
                                    : " completed"}
                                </p>
                              )}
                              {a.type === "reward" && (
                                <p className="mb-0 small text-muted">
                                  Reward type: {a.typeDetail?.rewardType ?? a.rewardType ?? "—"}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {/* ——— Earn history (rewarded credit grants on user doc) ——— */}
          {activeTab === "earn-history" && (
            userLoading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status" />
                <p className="mt-2 mb-0 text-muted small">Loading…</p>
              </div>
            ) : earnHistoryAllCount === 0 ? (
              <div
                className="text-center py-5 px-4 rounded-4 position-relative overflow-hidden"
                style={{
                  background: "linear-gradient(165deg, #f0fdfa 0%, #ecfeff 45%, #f8fafc 100%)",
                  border: "1px solid rgba(20, 184, 166, 0.18)",
                  boxShadow: "0 20px 50px -24px rgba(20, 184, 166, 0.35)",
                }}
              >
                <div
                  className="position-absolute rounded-circle"
                  style={{
                    width: 180,
                    height: 180,
                    background: "radial-gradient(circle, rgba(20,184,166,0.12) 0%, transparent 70%)",
                    top: -60,
                    right: -40,
                    pointerEvents: "none",
                  }}
                />
                <div
                  className="d-inline-flex align-items-center justify-content-center mb-4 position-relative"
                  style={{
                    width: 88,
                    height: 88,
                    borderRadius: "28px",
                    background: "linear-gradient(145deg, #ffffff 0%, #f0fdfa 100%)",
                    border: "1px solid rgba(20, 184, 166, 0.25)",
                    boxShadow: "0 10px 28px -8px rgba(20, 184, 166, 0.35), inset 0 1px 0 rgba(255,255,255,0.9)",
                  }}
                >
                  <Icon icon="mdi:wallet-giftcard-outline" style={{ fontSize: "40px", color: "#0d9488" }} />
                </div>
                <h6 className="fw-bold mb-2 position-relative" style={{ color: "#134e4a", letterSpacing: "-0.02em" }}>
                  No earn history yet
                </h6>
                <p className="mb-0 small position-relative mx-auto text-muted" style={{ maxWidth: 320, lineHeight: 1.6 }}>
                  When this user earns credits in the app—rewards, promos, or ad grants—they’ll show up here with time and
                  amount.
                </p>
              </div>
            ) : (
              <div className="earn-history-panel">
                {/* Filters (client-side; data is already on user doc) */}
                <div
                  className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4 p-3 rounded-4"
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <span className="small fw-semibold text-muted text-uppercase me-1" style={{ letterSpacing: "0.06em" }}>
                      Period
                    </span>
                    {[
                      { id: "all", label: "All time" },
                      { id: "today", label: "Today" },
                      { id: "yesterday", label: "Yesterday" },
                      { id: "range", label: "Date range" },
                    ].map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => {
                          setEarnFilter(o.id);
                          if (o.id !== "range") {
                            setEarnRangeStart("");
                            setEarnRangeEnd("");
                          }
                        }}
                        className="btn btn-sm rounded-pill border-0"
                        style={{
                          fontWeight: 600,
                          fontSize: "0.8125rem",
                          padding: "6px 14px",
                          background: earnFilter === o.id ? "linear-gradient(135deg, #487FFF 0%, #6366f1 100%)" : "#fff",
                          color: earnFilter === o.id ? "#fff" : "#64748b",
                          boxShadow: earnFilter === o.id ? "0 4px 12px rgba(72,127,255,0.35)" : "0 1px 2px rgba(0,0,0,0.06)",
                          border: earnFilter === o.id ? "none" : "1px solid #e2e8f0 !important",
                        }}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                  {earnFilter === "range" && (
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        style={{ width: "auto", fontSize: "0.8125rem" }}
                        value={earnRangeStart}
                        onChange={(e) => setEarnRangeStart(e.target.value)}
                        aria-label="Range start"
                      />
                      <span className="text-muted small">to</span>
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        style={{ width: "auto", fontSize: "0.8125rem" }}
                        value={earnRangeEnd}
                        onChange={(e) => setEarnRangeEnd(e.target.value)}
                        aria-label="Range end"
                      />
                      {(!earnRangeStart || !earnRangeEnd) && (
                        <span className="small text-muted">Select both dates</span>
                      )}
                    </div>
                  )}
                  <div className="small text-muted ms-auto">
                    {earnRangeIncomplete ? (
                      <>
                        <strong className="text-dark">{earnHistoryAllCount}</strong> event{earnHistoryAllCount !== 1 ? "s" : ""} on
                        file — <span className="text-muted">choose both dates to filter</span>
                      </>
                    ) : earnFilterActive ? (
                      <>
                        Showing <strong className="text-dark">{earnHistoryStats.count}</strong> of {earnHistoryAllCount} ·{" "}
                        <strong className="text-dark">{earnFilterLabel}</strong>
                      </>
                    ) : (
                      <>
                        <strong className="text-dark">{earnHistoryAllCount}</strong> event{earnHistoryAllCount !== 1 ? "s" : ""}{" "}
                        <span className="text-muted">(all time)</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Daily trend (IST); separate from list period filter */}
                <div
                  className="mb-4 p-3 p-md-4 rounded-4 border"
                  style={{ background: "#fff", borderColor: "#e2e8f0", boxShadow: "0 4px 24px -12px rgba(15, 118, 110, 0.12)" }}
                >
                  <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <Icon icon="mdi:chart-bell-curve" style={{ fontSize: "20px", color: "#0d9488" }} />
                        <span className="fw-semibold" style={{ fontSize: "0.9375rem", color: "#0f172a" }}>
                          Earn events by day
                        </span>
                      </div>
                      <p className="mb-0 small text-muted mt-1" style={{ fontSize: "0.8rem" }}>
                        <strong>{earnChartWindowTotal}</strong> events in window · calendar days <strong>IST (UTC+5:30)</strong>
                      </p>
                    </div>
                    <div className="d-flex align-items-center gap-1 flex-shrink-0">
                      <span className="small text-muted text-nowrap me-1">Range</span>
                      {[7, 14, 30].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setEarnChartDays(d)}
                          className="btn btn-sm rounded-pill border-0"
                          style={{
                            fontWeight: 600,
                            fontSize: "0.75rem",
                            padding: "4px 12px",
                            background: earnChartDays === d ? "linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)" : "#f1f5f9",
                            color: earnChartDays === d ? "#fff" : "#64748b",
                            border: earnChartDays === d ? "none" : "1px solid #e2e8f0",
                          }}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>
                  <ReactApexChart type="line" height={168} series={earnChartSeries} options={earnChartOptions} />
                </div>

                {earnRangeIncomplete ? (
                  <div className="text-center py-5 px-4 rounded-4 border" style={{ background: "#f8fafc", borderColor: "#e2e8f0" }}>
                    <Icon icon="mdi:calendar-range" style={{ fontSize: "44px", color: "#94a3b8" }} className="mb-3 d-block mx-auto" />
                    <p className="fw-semibold mb-1" style={{ color: "#475569" }}>
                      Pick a start and end date
                    </p>
                    <p className="mb-0 small text-muted" style={{ maxWidth: 400, margin: "0 auto" }}>
                      Range uses whole calendar days in <strong>IST (UTC+5:30)</strong>, matching the timestamps shown in the list.
                    </p>
                  </div>
                ) : earnHistoryStats.count === 0 && earnFilterActive ? (
                  <div className="text-center py-5 px-4">
                    <Icon icon="mdi:filter-variant-remove" style={{ fontSize: "48px", color: "#94a3b8" }} className="mb-3 d-block mx-auto" />
                    <p className="fw-semibold mb-1" style={{ color: "#334155" }}>
                      No earn events in this period
                    </p>
                    <p className="small text-muted mb-3">{earnFilterLabel}</p>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary rounded-pill px-4"
                      onClick={() => {
                        setEarnFilter("all");
                        setEarnRangeStart("");
                        setEarnRangeEnd("");
                      }}
                    >
                      Show all ({earnHistoryAllCount})
                    </button>
                  </div>
                ) : (
                  <>
                <div
                  className="rounded-4 p-3 p-md-4 mb-4 position-relative overflow-hidden"
                  style={{
                    background: "linear-gradient(125deg, #0f766e 0%, #14b8a6 42%, #2dd4bf 100%)",
                    boxShadow: "0 18px 40px -12px rgba(15, 118, 110, 0.45)",
                  }}
                >
                  <div
                    className="position-absolute opacity-25"
                    style={{
                      width: 200,
                      height: 200,
                      borderRadius: "50%",
                      background: "#fff",
                      filter: "blur(40px)",
                      top: -80,
                      right: -40,
                      pointerEvents: "none",
                    }}
                  />
                  <div className="row g-3 position-relative align-items-center">
                    <div className="col-md-4">
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="d-flex align-items-center justify-content-center flex-shrink-0 rounded-3"
                          style={{
                            width: 52,
                            height: 52,
                            background: "rgba(255,255,255,0.2)",
                            backdropFilter: "blur(8px)",
                            border: "1px solid rgba(255,255,255,0.35)",
                          }}
                        >
                          <Icon icon="mdi:chart-line-variant" style={{ fontSize: "26px", color: "#fff" }} />
                        </div>
                        <div>
                          <p className="mb-0 small text-white opacity-85" style={{ fontSize: "0.72rem", letterSpacing: "0.06em" }}>
                            TOTAL EARNED{earnFilterActive ? " (FILTERED)" : " (ALL TIME)"}
                          </p>
                          <p className="mb-0 fw-bold text-white" style={{ fontSize: "1.5rem", letterSpacing: "-0.03em" }}>
                            {earnHistoryStats.total.toLocaleString()}
                            <span className="fw-semibold ms-1" style={{ fontSize: "0.95rem", opacity: 0.9 }}>
                              credits
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="d-flex align-items-center gap-3 justify-content-md-center">
                        <div
                          className="d-flex align-items-center justify-content-center flex-shrink-0 rounded-3 d-none d-sm-flex"
                          style={{
                            width: 52,
                            height: 52,
                            background: "rgba(255,255,255,0.2)",
                            backdropFilter: "blur(8px)",
                            border: "1px solid rgba(255,255,255,0.35)",
                          }}
                        >
                          <Icon icon="mdi:wallet-outline" style={{ fontSize: "26px", color: "#fff" }} />
                        </div>
                        <div className="text-md-center">
                          <p className="mb-0 small text-white opacity-85" style={{ fontSize: "0.72rem", letterSpacing: "0.06em" }}>
                            CURRENT BALANCE
                          </p>
                          <p className="mb-0 fw-bold text-white" style={{ fontSize: "1.35rem" }}>
                            {(user?.creditPoints != null ? Number(user.creditPoints) : 0).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="col-md-4 text-md-end">
                      <span
                        className="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-pill"
                        style={{
                          background: "rgba(255,255,255,0.22)",
                          border: "1px solid rgba(255,255,255,0.35)",
                          color: "#fff",
                          fontSize: "0.875rem",
                          fontWeight: 600,
                        }}
                      >
                        <Icon icon="mdi:history" style={{ fontSize: "18px", opacity: 0.95 }} />
                        {earnHistoryStats.count} event{earnHistoryStats.count !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Timeline */}
                <div style={{ position: "relative" }}>
                  {earnHistoryStats.sortedDates.map(([dateStr, rows]) => (
                    <div key={dateStr} className="mb-4">
                      <div
                        className="d-flex align-items-center gap-2 mb-3"
                        style={{ fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.1em", color: "#64748b" }}
                      >
                        <span className="fw-bold">
                          {dateStr === earnHistoryStats.unknownKey ? "Unknown date" : formatDateGroup(dateStr)}
                        </span>
                        <span className="flex-grow-1" style={{ height: 1, background: "linear-gradient(90deg, #e2e8f0, transparent)" }} />
                      </div>
                      <div className="d-flex flex-column gap-3">
                        {rows.map((row, i) => {
                          const amt = Number(row?.amount ?? 0);
                          const at = row?.at;
                          return (
                            <div
                              key={`${at}-${i}`}
                              className="d-flex align-items-stretch gap-3 p-3 p-md-4 rounded-4"
                              style={{
                                background: "linear-gradient(180deg, #ffffff 0%, #fafafa 100%)",
                                border: "1px solid #e2e8f0",
                                boxShadow: "0 4px 20px -6px rgba(15, 23, 42, 0.08)",
                                transition: "box-shadow 0.2s ease, transform 0.2s ease",
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.boxShadow = "0 12px 32px -8px rgba(20, 184, 166, 0.22)";
                                e.currentTarget.style.transform = "translateY(-1px)";
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.boxShadow = "0 4px 20px -6px rgba(15, 23, 42, 0.08)";
                                e.currentTarget.style.transform = "translateY(0)";
                              }}
                            >
                              <div
                                className="d-flex align-items-center justify-content-center flex-shrink-0 rounded-3"
                                style={{
                                  width: 48,
                                  height: 48,
                                  background: "linear-gradient(145deg, rgba(20,184,166,0.15) 0%, rgba(45,212,191,0.12) 100%)",
                                  border: "1px solid rgba(20, 184, 166, 0.25)",
                                }}
                              >
                                <Icon icon="mdi:plus-circle" style={{ fontSize: "26px", color: "#0d9488" }} />
                              </div>
                              <div className="flex-grow-1 min-width-0">
                                <div className="d-flex flex-wrap align-items-baseline gap-2 mb-1">
                                  <span className="fw-bold" style={{ color: "#0f172a", fontSize: "1rem" }}>
                                    Credits earned
                                  </span>
                                  {at && (
                                    <span className="small text-muted">
                                      {moment(at).fromNow()}
                                    </span>
                                  )}
                                </div>
                                <p className="mb-0 small" style={{ color: "#64748b", lineHeight: 1.5 }}>
                                  {at ? (
                                    <>
                                      <span className="text-dark fw-medium">{formatTimestampToIST(at)}</span>
                                      <span className="text-muted"> · IST</span>
                                    </>
                                  ) : (
                                    "—"
                                  )}
                                </p>
                              </div>
                              <div className="text-end flex-shrink-0 d-flex flex-column justify-content-center">
                                <span
                                  className="fw-bold rounded-pill px-3 py-2 d-inline-block"
                                  style={{
                                    fontSize: "1.05rem",
                                    color: "#0f766e",
                                    background: "linear-gradient(180deg, rgba(240,253,250,1) 0%, rgba(204,251,241,0.65) 100%)",
                                    border: "1px solid rgba(20, 184, 166, 0.35)",
                                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.9)",
                                  }}
                                >
                                  +{amt.toLocaleString()}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                  </>
                )}
              </div>
            )
          )}

          {/* ——— Notifications ——— */}
          {activeTab === "notifications" && <UserNotificationsSection userId={userId} />}

          {/* ——— Analytics: source-based counts (not Activity collection) ——— */}
          {activeTab === "analytics" && (
            <div className="d-flex flex-column gap-4">
              {!appsReady ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary" role="status" />
                  <p className="mt-3 mb-0 text-muted small">Loading app context…</p>
                </div>
              ) : (
                <>
                  <div>
                    <h6 className="fw-semibold mb-3" style={{ color: "#374151" }}>Activity timeline</h6>
                    <ActivityLineChartWidget packageName={selectedApp?.packageName} userId={userId} embedded />
                  </div>
                  <div>
                    <h6 className="fw-semibold mb-3" style={{ color: "#374151" }}>Source timeline (face swap / video)</h6>
                    <UserSourceActivityChart packageName={selectedApp?.packageName} userId={userId} embedded />
                  </div>
                </>
              )}
            </div>
          )}

        </div>
      </div>

      <EditCreditPointsModel
        open={editCp.open}
        setOpen={(o) => setEditCp((p) => ({ ...p, open: o }))}
        creditPoints={editCp.creditPoints}
        userId={userId}
        userName={editCp.userName}
        fetchData={mutateUser}
      />

      <EditUserNameModel
        open={editUserName.open}
        setOpen={(o) => setEditUserName((p) => ({ ...p, open: o }))}
        name={editUserName.name}
        userId={userId}
        userEmail={user?.email}
        fetchData={mutateUser}
      />

      <EditDailyAdImageLimitModel
        open={editDailyAdLimit.open}
        setOpen={(o) => setEditDailyAdLimit((p) => ({ ...p, open: o }))}
        maxDailyAdImageLimit={editDailyAdLimit.maxDailyAdImageLimit}
        userId={userId}
        userName={editDailyAdLimit.userName}
        fetchData={mutateUser}
      />

      {/* Send Notification Modal */}
      <SendNotificationModal
        open={sendNotificationModalOpen}
        onClose={() => setSendNotificationModalOpen(false)}
        onSuccess={() => {
          setSendNotificationModalOpen(false);
          toast.success("Notification sent successfully!");
        }}
        userId={userId}
      />

      {/* Device Info Popup — mobile shape */}
      <Modal
        show={deviceInfoPopupOpen}
        onHide={() => setDeviceInfoPopupOpen(false)}
        centered
        size="sm"
        contentClassName="border-0 shadow-none bg-transparent"
        dialogClassName="mb-0"
      >
        <Modal.Body className="p-0 border-0 bg-transparent d-flex justify-content-center">
          <div
            className="position-relative"
            style={{
              width: "min(280px, 100%)",
              maxWidth: 280,
              background: "linear-gradient(145deg, #1F2937 0%, #111827 100%)",
              borderRadius: 28,
              padding: 12,
              boxShadow: "0 12px 40px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.08)",
              border: "3px solid #374151",
            }}
          >
            <div
              className="position-absolute top-0 start-50 translate-middle-x rounded-3"
              style={{ width: 100, height: 22, background: "#111827", zIndex: 2 }}
            />
            <div
              className="rounded-3 overflow-hidden position-relative"
              style={{
                background: "linear-gradient(180deg, #F9FAFB 0%, #F3F4F6 100%)",
                minHeight: 200,
                paddingTop: 20,
                paddingBottom: 16,
                paddingLeft: 14,
                paddingRight: 14,
                border: "1px solid #E5E7EB",
              }}
            >
              <div className="d-flex align-items-center gap-2 mb-3">
                <div
                  className="d-flex align-items-center justify-content-center rounded-2"
                  style={{ width: 36, height: 36, background: "linear-gradient(135deg, #487FFF 0%, #8B5CF6 100%)" }}
                >
                  <Icon icon="mdi:cellphone" style={{ fontSize: "20px", color: "#fff" }} />
                </div>
                <span className="fw-bold" style={{ fontSize: "0.9375rem", color: "#1F2937" }}>Device Info</span>
              </div>
              <div className="d-flex flex-column gap-2" style={{ fontSize: "0.8125rem" }}>
                {user?.deviceInfo && [
                  { label: "Location", value: user.deviceInfo.location || user.deviceInfo.city, icon: "mdi:map-marker" },
                  { label: "Manufacturer", value: user.deviceInfo.manufacturer, icon: "mdi:factory" },
                  { label: "Model", value: user.deviceInfo.model, icon: "mdi:cellphone" },
                  { label: "Identifier", value: user.deviceInfo.identifier, icon: "mdi:identifier" },
                  { label: "OS Version", value: user.deviceInfo.osVersion, icon: "mdi:android" },
                ].filter(({ value }) => value).map(({ label, value, icon }) => (
                  <div
                    key={label}
                    className="d-flex align-items-center gap-2 p-2 rounded-2"
                    style={{ background: "#fff", border: "1px solid #E5E7EB" }}
                  >
                    <Icon icon={icon} style={{ fontSize: "16px", color: "#487FFF", flexShrink: 0 }} />
                    <div className="min-w-0 flex-grow-1">
                      <span className="d-block text-muted" style={{ fontSize: "0.6875rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</span>
                      <span className="fw-medium text-break" style={{ color: "#1F2937" }}>{value}</span>
                    </div>
                  </div>
                ))}
                {/* Notification permission — from user root */}
                {user && (
                  <div
                    className="d-flex align-items-center gap-2 p-2 rounded-2"
                    style={{
                      background: user.notificationPermission ? "rgba(16, 185, 129, 0.08)" : "rgba(107, 114, 128, 0.08)",
                      border: `1px solid ${user.notificationPermission ? "rgba(16, 185, 129, 0.3)" : "#E5E7EB"}`,
                    }}
                  >
                    <Icon
                      icon={user.notificationPermission ? "mdi:bell-check" : "mdi:bell-off"}
                      style={{ fontSize: "16px", color: user.notificationPermission ? "#10B981" : "#6B7280", flexShrink: 0 }}
                    />
                    <div className="min-w-0 flex-grow-1">
                      <span className="d-block text-muted" style={{ fontSize: "0.6875rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>Notification permission</span>
                      <span className="fw-medium" style={{ color: user.notificationPermission ? "#047857" : "#6B7280" }}>
                        {user.notificationPermission ? "Allowed" : "Not allowed"}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default UserDetailsLayer;
