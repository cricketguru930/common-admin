/** Resolve activity counts for dashboard charts/tables (all | android | ios). */
export function getActivityCountForPlatform(row, platform = "all") {
  if (!row) return {};
  if (platform === "all") return row.activityCount || {};
  const list = Array.isArray(row.platformActivityCounts) ? row.platformActivityCounts : [];
  const hit = list.find((p) => p?.platform === platform);
  return hit?.activityCount || {};
}

export function sumActivityCount(ac, keys) {
  if (!ac || !keys?.length) return 0;
  return keys.reduce((sum, key) => sum + (Number(ac[key]) || 0), 0);
}
