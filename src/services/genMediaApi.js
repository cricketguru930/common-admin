import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * Fetch GenMedia data with server-side pagination and filters
 * @param {Object} params
 * @param {number} [params.page=1]
 * @param {number} [params.limit=24]
 * @param {Object} [params.sort] - e.g. { createdAt: -1 }
 * @param {string} [params.search]
 * @param {string} [params.startDate] - ISO date
 * @param {string} [params.endDate] - ISO date
 * @param {string} [params.packageName]
 * @param {'image'|'video'|'kissing'} [params.kind] — list tab (default image)
 * @param {string} [params.userId] — restrict to this user (admin user profile)
 * @returns {Promise} API response with data.data.genMedia_data and data.data.pagination
 */
export const fetchGenMediaPaginated = async (params = {}) => {
  try {
    const payload = {
      page: params.page ?? 1,
      limit: params.limit ?? 24,
      sort: params.sort ?? { createdAt: -1 },
    };
    if (params.kind && params.kind !== "image") payload.kind = params.kind;
    if (params.search?.trim()) payload.search = params.search.trim();
    if (params.startDate) payload.startDate = params.startDate;
    if (params.endDate) payload.endDate = params.endDate;
    if (params.packageName?.trim()) payload.packageName = params.packageName.trim();
    const uid = params.userId ?? params.createdBy;
    if (uid != null && String(uid).trim()) payload.userId = String(uid).trim();

    const response = await axiosInstance.post("admin/getAllGenMedia", payload);
    return response.data;
  } catch (error) {
    console.error("Error fetching GenMedia data:", error);
    throw error;
  }
};

/**
 * @deprecated Use fetchGenMediaPaginated for server-side pagination
 */
export const fetchGenMediaData = async (page = 1, limit = 10, packageName = null) => {
  return fetchGenMediaPaginated({ page, limit, packageName });
};

/**
 * @deprecated Avoid fetching all data; use fetchGenMediaPaginated with page/limit
 */
export const fetchAllGenMediaData = async (totalCount, packageName = null) => {
  return fetchGenMediaPaginated({ page: 1, limit: Math.min(totalCount, 500), packageName });
};

