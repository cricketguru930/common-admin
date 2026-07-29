import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * Get all banners
 * GET admin/banner
 * @returns {Promise<Array>}
 */
export const getBanners = async () => {
  try {
    const res = await axiosInstance.get("admin/banner");
    return res?.data?.data || [];
  } catch (error) {
    throw error;
  }
};

/**
 * Add a new banner
 * POST admin/banner/add
 * @param {object} payload
 * @returns {Promise<object>}
 */
export const addBanner = async (payload) => {
  try {
    const res = await axiosInstance.post("admin/banner/add", payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Update a banner
 * PUT admin/banner/update/{id}
 * @param {string} id
 * @param {object} payload
 * @returns {Promise<object>}
 */
export const updateBanner = async (id, payload) => {
  try {
    const res = await axiosInstance.put(`admin/banner/update/${id}`, payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Delete a banner (soft delete)
 * DELETE admin/banner/delete/{id}
 * @param {string} id
 * @returns {Promise<object>}
 */
export const deleteBanner = async (id) => {
  try {
    const res = await axiosInstance.delete(`admin/banner/delete/${id}`);
    return res?.data;
  } catch (error) {
    throw error;
  }
};
