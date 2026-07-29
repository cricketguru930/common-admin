import axiosInstance from '@/axiosInstance/axiosInstance'
import useSWR from 'swr'
import { useApp } from '@/context/AppContext'

// Fetch all filters at once (limit 500) - app-wise with packageName
const fetchAllFilters = async ([_, category_id, packageName]) => {
  const payload = {
    page: 1,
    limit: 500,
  };
  if (category_id && category_id !== "all") {
    payload.categoryId = category_id;
  }
  if (packageName) {
    payload.packageName = packageName;
  }
  const response = await axiosInstance.post("admin/filter/get", payload);
  return response?.data?.data;
};

const useFilterList = (category_id) => {
  const { selectedApp } = useApp();
  const packageName = selectedApp?.packageName || null;
  const key = category_id === "all" || !category_id
    ? ["filters-all", "all", packageName]
    : ["filters-all", category_id, packageName];

  return useSWR(packageName ? key : null, fetchAllFilters, {
    revalidateOnFocus: false,        // Don't refetch on window focus
    revalidateOnReconnect: false,    // Don't refetch on reconnect
    revalidateIfStale: false,        // Use cached data without revalidating on mount
    dedupingInterval: 60 * 60 * 1000, // 1 hour - prevents duplicate calls within same hour
    keepPreviousData: true,
    // Behaviour:
    // 1. First visit (no cache) -> fetch API once
    // 2. Subsequent visits (cache available) -> serve cache, skip API
    // 3. Manual mutate() -> refresh data
  })
}

export default useFilterList