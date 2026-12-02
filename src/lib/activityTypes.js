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

const EXTRA_ACTIVITY_COLORS = ["#64748B", "#0F766E", "#B45309", "#0369A1", "#BE123C", "#7C3AED", "#65A30D", "#C2410C"];
const KNOWN_ACTIVITY_KEYS = new Set(ALL_ACTIVITY_TYPE_KEYS);

/** `WALLPAPER_SET` → `Wallpaper Set`. Known keys keep their existing labels. */
export function formatActivityTypeLabel(key) {
  const known = ACTIVITY_TYPE_OPTIONS.find((o) => o.key === key);
  if (known) return known.label;
  return String(key || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b[a-z]/g, (char) => char.toUpperCase());
}

export function activityTypeMeta(key, index = 0) {
  const known = ACTIVITY_TYPE_OPTIONS.find((o) => o.key === key);
  if (known) return known;
  return {
    key,
    label: formatActivityTypeLabel(key),
    icon: "mdi:lightning-bolt-outline",
    color: EXTRA_ACTIVITY_COLORS[index % EXTRA_ACTIVITY_COLORS.length],
  };
}

/** Keys sitting on count rows (totals and per-platform). */
export function collectActivityCountKeys(rows) {
  const keys = [];
  (rows || []).forEach((row) => {
    const sources = [row?.activityCount];
    if (Array.isArray(row?.platformActivityCounts)) {
      row.platformActivityCounts.forEach((entry) => sources.push(entry?.activityCount));
    }
    sources.forEach((src) => {
      if (src && typeof src === "object") keys.push(...Object.keys(src));
    });
  });
  return keys;
}

/**
 * Known types stay filtered by `allowedActivityTypes`.
 * App-reported types (not in the fixed list) are added on top.
 */
export function buildVisibleActivityTypeConfig(app, extraKeys = []) {
  const knownConfig = filterActivityTypeConfig(ACTIVITY_TYPE_OPTIONS, getAllowedActivityTypesForApp(app));
  const seen = new Set();
  const extras = [];
  const raw = [
    ...(Array.isArray(app?.activityTypes) ? app.activityTypes : []),
    ...(Array.isArray(extraKeys) ? extraKeys : []),
  ];
  raw.forEach((item) => {
    const key = String(item || "").trim();
    if (!key || KNOWN_ACTIVITY_KEYS.has(key) || seen.has(key)) return;
    seen.add(key);
    extras.push(key);
  });
  extras.sort();
  return [...knownConfig, ...extras.map((key, index) => activityTypeMeta(key, index))];
}
