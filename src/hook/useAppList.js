import useSWR from "swr";
import { getAllApps } from "@/services/appApi";

const useAppList = () => {
  return useSWR("admin-apps-all", getAllApps, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 60 * 60 * 1000,
    keepPreviousData: true,
  });
};

export default useAppList;
