import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * Get all apps
 * GET admin/app
 * @returns {Promise<Array>}
 */
export const getAllApps = async () => {
  try {
    const res = await axiosInstance.get("admin/app");
    return res?.data?.data ?? res?.data ?? [];
  } catch (error) {
    throw error;
  }
};

/**
 * Create a new app
 * POST admin/app/add
 * @param {object} payload - { name, packageName, creditPoints, image?, isActive?, imageService?, videoService?, maxStudioApiKey?, wavespeedApiKey?, ... }
 * @returns {Promise<object>}
 */
export const createApp = async (payload) => {
  try {
    const res = await axiosInstance.post("admin/app/add", payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Update an app
 * PUT admin/app/update/{id}
 * @param {string} id - App ID
 * @param {object} payload - { name?, packageName?, creditPoints?, image?, isActive?, imageService?, videoService?, maxStudioApiKey?, wavespeedApiKey?, ... }
 * @returns {Promise<object>}
 */
export const updateApp = async (id, payload) => {
  try {
    const res = await axiosInstance.put(`admin/app/update/${id}`, payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Delete an app
 * DELETE admin/app/delete/{id}
 * @param {string} id - App ID
 * @returns {Promise<object>}
 */
export const deleteApp = async (id) => {
  try {
    const res = await axiosInstance.delete(`admin/app/delete/${id}`);
    return res?.data;
  } catch (error) {
    throw error;
  }
};
