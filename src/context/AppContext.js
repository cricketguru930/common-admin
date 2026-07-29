"use client";

import { createContext, useContext, useState, useEffect, useMemo, useCallback } from "react";
import useAppList from "@/hook/useAppList";
import { useAuth } from "@/context/UserAuthContext";

export const SELECTED_APP_KEY = "admin_selected_app_id";

const AppContext = createContext(null);

function getInitialSelectedId() {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(SELECTED_APP_KEY) || null;
  } catch {
    return null;
  }
}

export function AppProvider({ children }) {
  const { data: appList = [], isLoading: appsLoading } = useAppList();
  const { isSubadmin, allowedAppIds } = useAuth() || {};
  const [selectedId, setSelectedIdState] = useState(getInitialSelectedId);

  const allApps = Array.isArray(appList) ? appList : [];

  // For subadmins, only expose the apps explicitly granted by the main admin.
  // Admin sees everything.
  const apps = useMemo(() => {
    if (!isSubadmin) return allApps;
    const allowedSet = new Set((allowedAppIds || []).map(String));
    return allApps.filter((a) => allowedSet.has(String(a._id)));
  }, [allApps, isSubadmin, allowedAppIds]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem(SELECTED_APP_KEY);
    if (saved) setSelectedIdState(saved);
  }, []);

  // If the persisted selectedId is no longer in the visible app list (e.g.
  // a subadmin lost access to that app), reset to the first available app.
  useEffect(() => {
    if (!apps.length) return;
    const stillVisible = apps.some((a) => a._id === selectedId);
    if (!stillVisible) {
      const fallbackId = apps[0]?._id || null;
      setSelectedIdState(fallbackId);
      try {
        if (fallbackId) localStorage.setItem(SELECTED_APP_KEY, fallbackId);
      } catch (_) {}
    }
  }, [apps, selectedId]);

  const setSelectedId = useCallback((id) => {
    setSelectedIdState(id);
    try {
      if (id) localStorage.setItem(SELECTED_APP_KEY, id);
    } catch (_) {}
  }, []);

  const selectedApp = useMemo(() => {
    if (!apps.length) return null;
    const found = apps.find((a) => a._id === selectedId);
    return found || apps[0] || null;
  }, [apps, selectedId]);

  // `appsReady` is TRUE once the app list has finished its initial load.
  // Any dashboard/api-call that depends on the selected app MUST wait for
  // this flag to avoid an extra "packageName-less" request on page refresh.
  const appsReady = !appsLoading;

  const value = useMemo(
    () => ({ selectedApp, setSelectedId, apps, appsLoading, appsReady }),
    [selectedApp, setSelectedId, apps, appsLoading, appsReady]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) return { selectedApp: null, setSelectedId: () => {}, apps: [], appsLoading: false, appsReady: false };
  return ctx;
}
