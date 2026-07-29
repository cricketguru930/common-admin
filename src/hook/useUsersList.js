import axiosInstance from "@/axiosInstance/axiosInstance";
import useSWR from "swr";

const fetchUsers = async ([_, page, limit, sort, debouncedSearch, filterData, packageName]) => {
  const body = {
    page,
    limit,
    ...(sort && { sort }),
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(filterData && { ...filterData }),
    ...(packageName && { packageName }),
  };
  const response = await axiosInstance.post("admin/getAlluser", body);
  return response?.data?.data;
};

/**
 * @param {number} page
 * @param {number} limit
 * @param {object|null} sort
 * @param {string} search
 * @param {object} filterData
 * @param {string} [packageName] - Selected app package name (filters users by app)
 */
const useUsersList = (page, limit, sort, search, filterData, packageName) => {
  const key =
    filterData === null
      ? null
      : ["users", page, limit, sort, search, filterData, packageName];
  return useSWR(key, fetchUsers, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 60 * 60 * 1000,
  });
};

export default useUsersList;