import axiosInstance from "@/axiosInstance/axiosInstance";
import useSWR from "swr";
import { useApp } from "@/context/AppContext";

/**
 * @param {null | 'image' | 'video'} typeFilter - omit or null = all categories (no `type` in request)
 */
const fetchCategories = async ([_, packageName, typeFilter]) => {
  if (!packageName) return null;
  const payload = {
    page: 1,
    limit: 500,
    packageName,
  };
  if (typeFilter === "image" || typeFilter === "video") {
    payload.type = typeFilter;
  }
  const response = await axiosInstance.post("admin/category/get", payload);
  return response?.data?.data;
};

/**
 * Fetch categories for the globally selected app.
 * @param {null | 'image' | 'video'} [typeFilter] - when set, server returns only that kind (legacy rows count as image).
 */
const useCategoryList = (typeFilter = null) => {
  const { selectedApp } = useApp();
  const packageName = selectedApp?.packageName || null;
  const typeKey = typeFilter === "image" || typeFilter === "video" ? typeFilter : "all";

  return useSWR(
    packageName ? ["categories", packageName, typeKey] : null,
    fetchCategories,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      keepPreviousData: true,
      revalidateOnMount: true,
    }
  );
};

export default useCategoryList;
