import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * Trigger the backend's batch `.m3u8` → `.mp4` converter for every pending video filter.
 * Backend route is token-free (`POST /admin/filter/convert-m3u8-to-mp4`) but we still
 * send through `axiosInstance` so the normal error interceptor handles failures.
 *
 * Optional `categoryId` scopes conversion to pending `.m3u8` video filters in that category only.
 * so the request can take a few minutes on a large backlog. We pass a generous per-request
 * `timeout` that overrides the 10s default in `axiosInstance`.
 */
export const convertPendingFilterM3u8ToMp4 = async (categoryId) => {
    const body = categoryId ? { categoryId } : {};
    const res = await axiosInstance.post(
        "admin/filter/convert-m3u8-to-mp4",
        body,
        { timeout: 10 * 60 * 1000 } // 10 minutes
    );
    return res?.data;
};
