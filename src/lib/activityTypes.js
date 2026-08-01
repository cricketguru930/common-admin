/** Shared activity-type options for app config + activity graphs. */
export const ACTIVITY_TYPE_OPTIONS = [
  { key: "userLogin", label: "User Login", icon: "mdi:login", color: "#3B82F6" },
  { key: "userRegister", label: "User Registered", icon: "mdi:account-plus", color: "#10B981" },
  { key: "imageCreated", label: "Image Created", icon: "mdi:image-plus", color: "#8B5CF6" },
  { key: "promptImageCreated", label: "Prompt Image Created", icon: "mdi:image-edit-outline", color: "#7C3AED" },
  { key: "promptCreated", label: "Prompt Created", icon: "mdi:text-box-edit-outline", color: "#6366F1" },
  { key: "videoCreated", label: "Video Created", icon: "mdi:video-plus-outline", color: "#0EA5E9" },
  { key: "planPurchased", label: "Plan Purchased", icon: "mdi:cart-check", color: "#F59E0B" },
  { key: "planRenewed", label: "Plan Renewed", icon: "mdi:refresh", color: "#EC4899" },
  { key: "earnCredit", label: "Earn credits", icon: "mdi:wallet-giftcard", color: "#14B8A6" },
  { key: "levelComplete", label: "Level Complete", icon: "mdi:trophy-variant", color: "#CA8A04" },
  { key: "reward", label: "Reward", icon: "mdi:gift-outline", color: "#F43F5E" },
];

export const ALL_ACTIVITY_TYPE_KEYS = ACTIVITY_TYPE_OPTIONS.map((o) => o.key);

/**
 * Resolve which activity types an app may show in graphs.
 * Empty / missing `allowedActivityTypes` → all types (backward compatible).
 */
export function getAllowedActivityTypesForApp(app) {
  const list = Array.isArray(app?.allowedActivityTypes)
    ? app.allowedActivityTypes.map(String).filter(Boolean)
    : [];
  if (!list.length) return [...ALL_ACTIVITY_TYPE_KEYS];
  const allowed = new Set(list);
  return ALL_ACTIVITY_TYPE_KEYS.filter((k) => allowed.has(k));
}

export function filterActivityTypeConfig(configList, allowedKeys) {
  const set = new Set(allowedKeys || []);
  return (configList || []).filter((c) => set.has(c.key));
}
