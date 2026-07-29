import useSWR from "swr";
import axiosInstance from "@/axiosInstance/axiosInstance";

const fetchUserImages = async ([_, userId, page, limit]) => {
  const response = await axiosInstance.post("admin/getUserImage", {
    userId,
    page,
    limit,
  });
  return response.data.data;
};

const useUserImageList = (userId, page, limit) => {
  const key = userId ? ["user-images", userId, page, limit] : null;
  return useSWR(key, fetchUserImages, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 60 * 60 * 1000, // 1 hour in ms
  }) 
}

export default useUserImageList