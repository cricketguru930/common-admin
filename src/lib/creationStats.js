/** Lifetime totals from app.creationStats (same mapping as admin dashboard API). */
export function readAppDashboardCounts(creationStats) {
  const cs = creationStats || {};
  return {
    activeUsers:
      (Number(cs.androidUserCount) || 0) + (Number(cs.iosUserCount) || 0),
    totalGenerateImage: Number(cs.faceSwapCreation) || 0,
  };
}
