import useSWR from "swr";
import { fetchUserById } from "@/services/userDetailApi";

const useUserDetail = (userId) => {
  const { data, error, isLoading, mutate } = useSWR(
    userId ? ["user-detail", userId] : null,
    () => fetchUserById(userId),
    { revalidateOnFocus: false }
  );
  return { user: data ?? null, error, isLoading, mutate };
};

export default useUserDetail;
