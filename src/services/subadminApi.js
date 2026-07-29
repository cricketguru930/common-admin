import axiosInstance from "@/axiosInstance/axiosInstance";

/** GET admin/subadmin */
export const getAllSubadmins = async () => {
  const res = await axiosInstance.get("admin/subadmin");
  return res?.data?.data ?? res?.data ?? [];
};

/** POST admin/subadmin/add — { name, email, password, allowedApps[], allowedTabs[] } */
export const createSubadmin = async (payload) => {
  const res = await axiosInstance.post("admin/subadmin/add", payload);
  return res?.data;
};

/** PUT admin/subadmin/update/:id */
export const updateSubadmin = async (id, payload) => {
  const res = await axiosInstance.put(`admin/subadmin/update/${id}`, payload);
  return res?.data;
};

/** DELETE admin/subadmin/delete/:id */
export const deleteSubadmin = async (id) => {
  const res = await axiosInstance.delete(`admin/subadmin/delete/${id}`);
  return res?.data;
};
