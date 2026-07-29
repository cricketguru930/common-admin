import axiosInstance from "@/axiosInstance/axiosInstance";

const fetcher = (url) => axiosInstance.get(url).then((res) => res.data);

export default fetcher;
