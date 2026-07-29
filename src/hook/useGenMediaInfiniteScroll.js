import { useState, useEffect, useCallback, useMemo } from "react";
import useSWR from "swr";
import moment from "moment";
import { fetchGenMediaPaginated } from "@/services/genMediaApi";

const PAGE_SIZE = 24;
const CACHE_KEY_PREFIX = "genMediaInfinite";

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
 * Infinite scroll for GenMedia with caching:
 * - First page is cached via SWR (no refetch on revisit unless Refresh is clicked).
 * - Refresh button triggers a fresh API call and updates cache.
 * - Load more appends pages and does not affect the cached first page.
 */
export default function useGenMediaInfiniteScroll(
  sortOrder,
  searchQuery,
  dateFilter,
  customDateRange,
  dateRange,
  packageName,
  mediaKind = "image"
) {
  const [extraPages, setExtraPages] = useState([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const sort = useMemo(() => ({ createdAt: sortOrder === "asc" ? 1 : -1 }), [sortOrder]);
  const dateRangeParams = getDateRangeFromFilters(dateFilter, customDateRange, dateRange);
  const filterKey = useMemo(
    () =>
      [
        mediaKind || "image",
        sortOrder,
        searchQuery?.trim() || "",
        dateRangeParams.startDate,
        dateRangeParams.endDate,
        packageName || "",
      ].join("|"),
    [mediaKind, sortOrder, searchQuery, dateRangeParams.startDate, dateRangeParams.endDate, packageName]
  );

  const fetcher = useCallback(async () => {
    const res = await fetchGenMediaPaginated({
      page: 1,
      limit: PAGE_SIZE,
      sort,
      kind: mediaKind,
      search: searchQuery?.trim() || undefined,
      startDate: dateRangeParams.startDate,
      endDate: dateRangeParams.endDate,
      packageName: packageName?.trim() || undefined,
    });
    const data = res?.data ?? res;
    const items = data?.genMedia_data ?? [];
    const pagination = data?.pagination ?? {};
    const total = pagination.total ?? 0;
    return { items, total };
  }, [
    mediaKind,
    sortOrder,
    searchQuery,
    dateRangeParams.startDate,
    dateRangeParams.endDate,
    packageName,
    sort,
  ]);

  const swrKey = [CACHE_KEY_PREFIX, filterKey];
  const { data: page1Data, error, isLoading, mutate: swrMutate } = useSWR(swrKey, fetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 0,
    revalidateIfStale: false,
    keepPreviousData: true,
  });

  const page1Items = page1Data?.items ?? [];
  const list = useMemo(
    () => [...page1Items, ...extraPages],
    [page1Items, extraPages]
  );
  const hasMore = totalCount > list.length;

  useEffect(() => {
    if (page1Data?.total != null) setTotalCount(page1Data.total);
  }, [page1Data?.total]);

  // Reset extra pages when filters change (totalCount updates from new page1Data)
  useEffect(() => {
    setExtraPages([]);
    setPage(1);
  }, [filterKey]);

  const fetchPage = useCallback(
    async (pageNum) => {
      const res = await fetchGenMediaPaginated({
        page: pageNum,
        limit: PAGE_SIZE,
        sort,
        kind: mediaKind,
        search: searchQuery?.trim() || undefined,
        startDate: dateRangeParams.startDate,
        endDate: dateRangeParams.endDate,
        packageName: packageName?.trim() || undefined,
      });
      const data = res?.data ?? res;
      const items = data?.genMedia_data ?? [];
      const pagination = data?.pagination ?? {};
      const total = pagination.total ?? 0;
      return { items, total };
    },
    [
      mediaKind,
      sortOrder,
      searchQuery,
      dateRangeParams.startDate,
      dateRangeParams.endDate,
      packageName,
      sort,
    ]
  );

  const loadMore = useCallback(() => {
    if (isLoadingMore || !hasMore || isLoading) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    fetchPage(nextPage)
      .then(({ items, total }) => {
        setExtraPages((prev) => [...prev, ...items]);
        setTotalCount(total);
        setPage(nextPage);
      })
      .catch(() => {})
      .finally(() => setIsLoadingMore(false));
  }, [page, hasMore, isLoading, isLoadingMore, fetchPage]);

  const mutate = useCallback(() => {
    setExtraPages([]);
    setPage(1);
    swrMutate();
  }, [swrMutate]);

  return {
    data: list,
    totalCount,
    hasMore,
    isLoading,
    isLoadingMore,
    error,
    loadMore,
    mutate,
    pageSize: PAGE_SIZE,
    isRefreshing: isLoading && list.length > 0,
  };
}
