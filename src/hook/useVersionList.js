import axiosInstance from "@/axiosInstance/axiosInstance";
import useSWR from "swr";
import { useApp } from "@/context/AppContext";

const fetchVersions = async ([_, packageName]) => {
  const params = packageName ? { packageName } : {};
  const response = await axiosInstance.get("admin/version", { params });
  return response?.data?.data || [];
};

const useVersionList = () => {
  const { selectedApp } = useApp();
  const packageName = selectedApp?.packageName || null;

  return useSWR(
    ["versions", packageName],
    fetchVersions,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60 * 60 * 1000, // 1 hour in ms
    }
  );
};

export default useVersionList;

