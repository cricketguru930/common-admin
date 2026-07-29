import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * Fetch user by ID
 * GET admin/getUser/:userId
 * Response: { data: { _id, name, email?, deviceInfo, deviceId, packageName, creditPoints, appOpenTimestamps, planDetail, isBlock, createdAt, ... } }
 * @param {string} userId
 * @returns {Promise<object|null>}
 */
export const fetchUserById = async (userId) => {
  if (!userId) return null;
  try {
    const res = await axiosInstance.get(`admin/getUser/${userId}`);
    const data = res?.data?.data ?? res?.data?.user ?? res?.data;
    if (data && typeof data === "object" && (data._id || data.deviceId)) return data;
    return null;
  } catch (_) {
    return null;
  }
};

/** @deprecated Plans come from user.planDetail via fetchUserById. Kept for backward compatibility. */
export const fetchUserTransactions = async () => ({ transactions: [] });
