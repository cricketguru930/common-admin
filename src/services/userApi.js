import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * Delete users
 * DELETE admin/deleteUsers
 * @param {object} payload - { userIds: ["id1", "id2"] }
 * @returns {Promise<object>}
 */
export const deleteUsers = async (payload) => {
  try {
    const res = await axiosInstance.delete("admin/deleteUsers", { data: payload });
    return res?.data;
  } catch (error) {
    throw error;
  }
};
