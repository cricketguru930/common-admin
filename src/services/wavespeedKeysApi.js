import axiosInstance from "@/axiosInstance/axiosInstance";

export const listWavespeedApiKeys = async () => {
  const res = await axiosInstance.get("admin/wavespeed-api-keys");
  return res?.data?.data ?? [];
};

export const getWavespeedApiKey = async (id) => {
  const res = await axiosInstance.get(`admin/wavespeed-api-keys/${id}`);
  return res?.data?.data;
};

export const createWavespeedApiKey = async (payload) => {
  const res = await axiosInstance.post("admin/wavespeed-api-keys/add", payload);
  return res?.data;
};

export const updateWavespeedApiKey = async (id, payload) => {
  const res = await axiosInstance.put(`admin/wavespeed-api-keys/update/${id}`, payload);
  return res?.data;
};

export const deleteWavespeedApiKey = async (id) => {
  const res = await axiosInstance.delete(`admin/wavespeed-api-keys/delete/${id}`);
  return res?.data;
};
