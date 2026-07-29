import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * Get all badges
 * GET admin/badge
 * @returns {Promise<Array>}
 */
export const getBadges = async () => {
  try {
    const res = await axiosInstance.get("admin/badge");
    return res?.data?.data || [];
  } catch (error) {
    throw error;
  }
};

/**
 * Add a new badge
 * POST admin/badge/add
 * @param {object} payload - { name: string, color: string }
 * @returns {Promise<object>}
 */
export const addBadge = async (payload) => {
  try {
    const res = await axiosInstance.post("admin/badge/add", payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Update a badge
 * PUT admin/badge/update/{id}
 * @param {string} id - Badge ID
 * @param {object} payload - { name: string, color: string }
 * @returns {Promise<object>}
 */
export const updateBadge = async (id, payload) => {
  try {
    const res = await axiosInstance.put(`admin/badge/update/${id}`, payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Delete a badge
 * DELETE admin/badge/delete/{id}
 * @param {string} id - Badge ID
 * @returns {Promise<object>}
 */
export const deleteBadge = async (id) => {
  try {
    const res = await axiosInstance.delete(`admin/badge/delete/${id}`);
    return res?.data;
  } catch (error) {
    throw error;
  }
};
