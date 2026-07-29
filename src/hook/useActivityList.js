import useSWR from "swr";
import { fetchActivities, fetchActivitiesUniqueUsers } from "@/services/activityApi";
import { useApp } from "@/context/AppContext";

/**
 * Server-paginated activities. Waits for appsReady to avoid an unscoped first request.
 * @param {Object} opts
 * @param {'list'|'unique'} opts.mode
 * @param {number} opts.page
 * @param {number} opts.limit
 * @param {string} opts.typeFilter
 * @param {string} opts.statusFilter
 * @param {string} opts.dayFilter dayPreset: '', 'today', …
 * @param {string} [opts.createdBy] user ObjectId when drilling down from unique users
 */
export default function useActivityList(opts = {}) {
  const { selectedApp, appsReady } = useApp();
  const packageName = selectedApp?.packageName ?? null;

  const {
    mode = "list",
    page = 1,
    limit = 20,
    typeFilter = "",
    statusFilter = "",
    dayFilter = "",
    createdBy = "",
  } = opts;

  const key =
    appsReady === false
      ? null
      : [
          "activities",
          mode,
          packageName,
          page,
          limit,
          typeFilter,
          statusFilter,
          dayFilter,
          createdBy || "",
        ];

  return useSWR(
    key,
    async () => {
      const base = {
        packageName: packageName || undefined,
        page,
        limit,
        type: typeFilter || undefined,
        status: statusFilter || undefined,
        dayPreset: dayFilter || undefined,
      };
      if (mode === "unique") {
        return fetchActivitiesUniqueUsers(base);
      }
      return fetchActivities({
        ...base,
        createdBy: createdBy || undefined,
      });
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateOnMount: true,
      revalidateIfStale: true,
    }
  );
}
