/**
 * Central registry of admin sidebar tabs.
 *
 * `key` is the stable identifier persisted in subadmin.allowedTabs on the backend.
 * Adding a tab here automatically makes it assignable to subadmins.
 *
 * NOTE: only tabs that should be permission-controlled live here.
 * Always-visible items (logo, profile, etc.) stay hardcoded in MasterLayout.
 */
export const SIDEBAR_TABS = [
  { key: "dashboard", href: "/", label: "Dashboard", icon: "solar:home-smile-angle-outline" },
  { key: "users", href: "/users-list", label: "Users", icon: "flowbite:users-group-outline" },
  { key: "category", href: "/category-list", label: "Category", icon: "heroicons:plus-circle" },
  { key: "shuffle-import", href: "/shuffle-import", label: "Shuffle import", icon: "mdi:shuffle-variant" },
  { key: "genmedia", href: "/genmedia-list", label: "GenMedia", icon: "solar:gallery-bold" },
  { key: "activity", href: "/activity", label: "Activity", icon: "solar:history-outline" },
  { key: "other-dashboard", href: "/other-dashboard", label: "Other", icon: "mdi:view-dashboard-outline" },
  { key: "notifications", href: "/notifications", label: "Notifications", icon: "mdi:bell-outline" },
  { key: "badges", href: "/badge-list", label: "Badges", icon: "mdi:badge-account" },
  { key: "banners", href: "/banner-list", label: "Banners", icon: "mdi:image-area" },
  { key: "app-reviews", href: "/app-reviews", label: "Rating & reviews", icon: "mdi:star-box-multiple-outline" },
  { key: "income-expense", href: "/income-expense", label: "Income & Expense", icon: "mdi:wallet-outline" },
  { key: "wavespeed-keys", href: "/wavespeed-keys", label: "WaveSpeed keys", icon: "mdi:key-variant" },
];

/**
 * Tabs visible only to the main admin (never to subadmins).
 * Rendered in the header profile dropdown, not in the sidebar.
 */
export const ADMIN_ONLY_TABS = [
  { key: "subadmins", href: "/subadmins", label: "Subadmins", icon: "mdi:account-multiple-plus" },
];

/** Map href -> tab key, used by ProtectedRoute to authorize the current page. */
export const HREF_TO_TAB_KEY = SIDEBAR_TABS.reduce((acc, t) => {
  acc[t.href] = t.key;
  return acc;
}, {});
