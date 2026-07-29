import useSWR from "swr";
import { useMemo } from "react";
import moment from "moment";
import { fetchGenMediaPaginated } from "@/services/genMediaApi";

/**
 * Convert dashboard filter state to API startDate/endDate
 */
function getDateRangeFromFilters(dateFilter, customDateRange, dateRange) {
  if (dateFilter === "today") {
    const d = moment().format("YYYY-MM-DD");
    return { startDate: d, endDate: d };
  }
  if (dateFilter === "yesterday") {
    const d = moment().subtract(1, "day").format("YYYY-MM-DD");
    return { startDate: d, endDate: d };
  }
  if (dateFilter === "custom" && typeof customDateRange === "number" && customDateRange > 0) {
    const endDate = moment().endOf("day");
    const startDate = moment().subtract(customDateRange - 1, "days").startOf("day");
    return {
      startDate: startDate.format("YYYY-MM-DD"),
      endDate: endDate.format("YYYY-MM-DD"),
    };
  }
  if (dateFilter === "dateRange" && dateRange?.startDate && dateRange?.endDate) {
    return {
      startDate: moment(dateRange.startDate).format("YYYY-MM-DD"),
      endDate: moment(dateRange.endDate).format("YYYY-MM-DD"),
    };
  }
  return {};
}

/**
 * Server-side paginated GenMedia list for GenMediaDashboard
 * @param {number} page
 * @param {number} pageSize
 * @param {string} sortOrder - 'asc' | 'desc'
 * @param {string} searchQuery
 * @param {string|null} dateFilter - 'today' | 'yesterday' | 'custom' | 'dateRange' | null
 * @param {number|null} customDateRange - number of days when dateFilter === 'custom'
 * @param {{ startDate?: Date, endDate?: Date }|null} dateRange - when dateFilter === 'dateRange'
 * @param {string|null} packageName
 * @param {boolean} uniqueOnly
 */
export default function useGenMediaPaginated(
  page,
  pageSize,
  sortOrder,
  searchQuery,
  dateFilter,
  customDateRange,
  dateRange,
  packageName,
  uniqueOnly
) {
  const sort = useMemo(
    () => ({ createdAt: sortOrder === "asc" ? 1 : -1 }),
    [sortOrder]
  );
  const dateRangeParams = useMemo(
    () => getDateRangeFromFilters(dateFilter, customDateRange, dateRange),
    [dateFilter, customDateRange, dateRange]
  );

  const key = [
    "genMediaPaginated",
    page,
    pageSize,
    sort,
    searchQuery?.trim() || "",
    dateRangeParams.startDate,
    dateRangeParams.endDate,
    packageName || "",
    !!uniqueOnly,
  ];

  const fetcher = async () => {
    const res = await fetchGenMediaPaginated({
      page,
      limit: pageSize,
      sort,
      search: searchQuery?.trim() || undefined,
      startDate: dateRangeParams.startDate,
      endDate: dateRangeParams.endDate,
      packageName: packageName?.trim() || undefined,
      uniqueOnly: uniqueOnly || undefined,
    });
    return res?.data ?? res;
  };

  const { data, error, isLoading, mutate } = useSWR(key, fetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 2000,
  });

  const genMediaList = data?.genMedia_data ?? [];
  const pagination = data?.pagination ?? {
    page: 1,
    limit: pageSize,
    totalPages: 0,
    total: 0,
  };

  return {
    data: genMediaList,
    pagination,
    totalCount: pagination.total,
    totalPages: pagination.totalPages,
    isLoading,
    error,
    mutate,
  };
}
