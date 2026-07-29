import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * Paginated activities (server-side filters + enrichment only for current page).
 * POST admin/activity/get
 */
export const fetchActivities = async (params = {}) => {
  const body = {
    page: params.page ?? 1,
    limit: params.limit ?? 20,
  };
  if (params.createdBy) body.createdBy = params.createdBy;
  if (params.packageName) body.packageName = params.packageName;
  if (params.type) body.type = params.type;
  if (params.status) body.status = params.status;
  if (params.dayPreset) body.dayPreset = params.dayPreset;

  const response = await axiosInstance.post("admin/activity/get", body);
  const payload = response?.data?.data ?? response?.data;
  return (
    payload || {
      activities: [],
      total: 0,
      state: { page: 1, limit: 20, page_limit: 1, total: 0 },
      uniqueUsersToday: 0,
      statusValues: [],
    }
  );
};

/**
 * Paginated distinct users by activity (for “Unique users” view).
 * POST admin/activity/unique-users
 */
export const fetchActivitiesUniqueUsers = async (params = {}) => {
  const body = {
    page: params.page ?? 1,
    limit: params.limit ?? 20,
  };
  if (params.packageName) body.packageName = params.packageName;
  if (params.type) body.type = params.type;
  if (params.status) body.status = params.status;
  if (params.dayPreset) body.dayPreset = params.dayPreset;

  const response = await axiosInstance.post("admin/activity/unique-users", body);
  const payload = response?.data?.data ?? response?.data;
  return (
    payload || {
      uniqueUsers: [],
      total: 0,
      state: { page: 1, limit: 20, page_limit: 1, total: 0 },
      uniqueUsersToday: 0,
    }
  );
};

/**
 * Super-admin only: admin + subadmin panel login history.
 * POST admin/activity/admin-logins
 */
export const fetchAdminLoginActivities = async (params = {}) => {
  const body = {
    page: params.page ?? 1,
    limit: params.limit ?? 20,
  };
  if (params.type) body.type = params.type;
  if (params.dayPreset) body.dayPreset = params.dayPreset;

  const response = await axiosInstance.post("admin/activity/admin-logins", body);
  const payload = response?.data?.data ?? response?.data;
  return (
    payload || {
      activities: [],
      total: 0,
      state: { page: 1, limit: 20, page_limit: 1, total: 0 },
    }
  );
};

/**
 * Delete multiple activities (bulk delete)
 */
export const deleteMultipleActivities = async (payload) => {
  const response = await axiosInstance.delete("admin/activities/bulk-delete", { data: payload });
  return response?.data?.data ?? response?.data;
};
