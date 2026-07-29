import axiosInstance from "@/axiosInstance/axiosInstance";
import useSWR from "swr";
import moment from "moment";

/**
 * Custom hook to fetch dashboard data with date filtering and selected app
 * @param {string} dateFilter - 'today', 'yesterday', 'custom', 'dateRange', or null
 * @param {number} customDateRange - Number of days for 'custom' filter
 * @param {object} dateRange - { startDate: Date, endDate: Date } for 'dateRange' filter
 * @param {string} packageName - Selected app package name (optional)
 */
const fetchDashboardData = async ([url, dateFilter, customDateRange, dateRange, packageName]) => {
  const params = new URLSearchParams();

  if (packageName) {
    params.append("packageName", packageName);
  }

  // Calculate dates based on filter type
  if (dateFilter === "today") {
    const today = moment().format("YYYY-MM-DD");
    params.append("startDate", today);
    params.append("endDate", today);
  } else if (dateFilter === "yesterday") {
    const yesterday = moment().subtract(1, "day").format("YYYY-MM-DD");
    params.append("startDate", yesterday);
    params.append("endDate", yesterday);
  } else if (dateFilter === "custom" && customDateRange) {
    const endDate = moment().format("YYYY-MM-DD");
    const startDate = moment().subtract(customDateRange - 1, "days").format("YYYY-MM-DD");
    params.append("startDate", startDate);
    params.append("endDate", endDate);
  } else if (dateFilter === "dateRange" && dateRange?.startDate && dateRange?.endDate) {
    params.append("startDate", moment(dateRange.startDate).format("YYYY-MM-DD"));
    params.append("endDate", moment(dateRange.endDate).format("YYYY-MM-DD"));
  }

  const queryString = params.toString();
  const finalUrl = queryString ? `${url}?${queryString}` : url;

  const response = await axiosInstance.get(finalUrl);
  return response.data;
};

/**
 * @param {boolean} enabled - When false, SWR is disabled (null key). Used to
 *        wait for the AppContext to finish loading so we don't fire a first
 *        request WITHOUT `packageName` and then re-fire it WITH `packageName`.
 */
export const useDashboardData = (dateFilter, customDateRange, dateRange, packageName, enabled = true) => {
  return useSWR(
    enabled ? ["admin/dashboard", dateFilter, customDateRange, dateRange, packageName] : null,
    fetchDashboardData,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60 * 60 * 1000, // 1 hour
    }
  );
};

