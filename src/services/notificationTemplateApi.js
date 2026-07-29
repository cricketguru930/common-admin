import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * Get all notification templates
 * GET admin/notificationTemplate
 * @returns {Promise<object>}
 */
export const getNotificationTemplates = async () => {
  try {
    const res = await axiosInstance.get("admin/notificationTemplate");
    return res?.data?.data || [];
  } catch (error) {
    throw error;
  }
};

/**
 * Add notification template
 * POST admin/notificationTemplate/add
 * @param {object} payload - { title: "", body: "", image: "", category: "" }
 * @returns {Promise<object>}
 */
export const addNotificationTemplate = async (payload) => {
  try {
    const res = await axiosInstance.post("admin/notificationTemplate/add", payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Update notification template
 * PUT admin/notificationTemplate/update/{template_id}
 * @param {string} templateId
 * @param {object} payload - { title: "", body: "", image: "", category: "" }
 * @returns {Promise<object>}
 */
export const updateNotificationTemplate = async (templateId, payload) => {
  try {
    const res = await axiosInstance.put(`admin/notificationTemplate/update/${templateId}`, payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Delete notification template
 * DELETE admin/notificationTemplate/delete/{template_id}
 * @param {string} templateId
 * @returns {Promise<object>}
 */
export const deleteNotificationTemplate = async (templateId) => {
  try {
    const res = await axiosInstance.delete(`admin/notificationTemplate/delete/${templateId}`);
    return res?.data;
  } catch (error) {
    throw error;
  }
};
