/** Display labels for known app `type` keys stored on the backend. */
export const APP_TYPE_LABELS = {
  aifaceswap: "AI Face Swap",
  prompt: "Prompt Apps",
  wallpaper: "Wallpaper Apps",
};

export function formatAppTypeLabel(type) {
  const key = String(type || "").trim().toLowerCase();
  if (!key) return "Other";
  return APP_TYPE_LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1);
}

/** Group apps by `type` for workspace switcher (subadmin list is already filtered upstream). */
export function groupAppsByType(apps) {
  const list = Array.isArray(apps) ? apps : [];
  const groups = new Map();

  for (const app of list) {
    const key = String(app?.type || "").trim().toLowerCase() || "__other__";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(app);
  }

  return Array.from(groups.entries())
    .map(([key, items]) => ({
      key,
      label: key === "__other__" ? "Other" : formatAppTypeLabel(key),
      apps: items,
    }))
    .sort((a, b) => {
      if (a.key === "__other__") return 1;
      if (b.key === "__other__") return -1;
      return a.label.localeCompare(b.label);
    });
}

export function groupKeyForApp(app) {
  return String(app?.type || "").trim().toLowerCase() || "__other__";
}
