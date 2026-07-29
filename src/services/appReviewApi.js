import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * @param {{
 *   packageName: string,
 *   page?: number,
 *   limit?: number,
 *   status?: string,
 *   startDate?: string,
 *   endDate?: string,
 * }} params
 */
export async function getAppReviews({ packageName, page = 1, limit = 20, status, startDate, endDate }) {
  const res = await axiosInstance.get("admin/appReview", {
    params: {
      packageName,
      page,
      limit,
      ...(status && status !== "all" ? { status } : {}),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    },
  });
  return res.data?.data ?? {};
}

/**
 * @param {string} id Review _id
 * @param {{ status?: string, creditPoints?: number | null, replyMessage?: string | null, notifyUser?: boolean }} payload
 */
export async function updateAppReview(id, payload) {
  const res = await axiosInstance.put(`admin/appReview/update/${id}`, payload);
  return res.data?.data ?? res.data;
}
