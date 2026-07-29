import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * Send notification to users
 * POST admin/notification/users
 * @param {object} payload - { userIds: [], title: "", body: "", image: "", url: "" (optional) }
 * @returns {Promise<object>}
 */
export const sendNotification = async (payload) => {
  try {
    const res = await axiosInstance.post("admin/notification/users", payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Get notifications
 * POST admin/notifications
 * @param {object} payload - { userId: "userId" } (optional, only for user detail page - userId as string, not array)
 * @returns {Promise<object>}
 */
export const getNotifications = async (payload = {}) => {
  try {
    const res = await axiosInstance.post("admin/notifications", payload);
    return res?.data?.data || [];
  } catch (error) {
    throw error;
  }
};

/**
 * Strategic / cron scheduled auto notifications (per app when packageName set)
 * POST admin/notifications/scheduled-auto
 * @param {object} payload - { packageName?, page?, limit?, status? }
 */
export const getScheduledAutoNotifications = async (payload = {}) => {
  try {
    const res = await axiosInstance.post("admin/notifications/scheduled-auto", payload);
    return res?.data?.data ?? null;
  } catch (error) {
    throw error;
  }
};

/**
 * Delete notifications
 * DELETE admin/notifications
 * @param {object} payload - { notificationIds: ["id1", "id2"] }
 * @returns {Promise<object>}
 */
export const deleteNotifications = async (payload) => {
  try {
    const res = await axiosInstance.delete("admin/notifications", { data: payload });
    return res?.data;
  } catch (error) {
    throw error;
  }
};
