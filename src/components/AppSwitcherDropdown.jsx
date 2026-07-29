"use client";

import { Icon } from "@iconify/react/dist/iconify.js";
import { useEffect, useLayoutEffect, useMemo, useState, useRef } from "react";
import useAppList from "@/hook/useAppList";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/UserAuthContext";
import ManageWorkspacesModal from "./model/ManageWorkspacesModal";
import AddEditAppModel from "./model/AddEditAppModel";
import { useImageUrl, resolveAppIconSrc, appIconImgProps } from "@/lib/imageUtils";
import { groupAppsByType, groupKeyForApp } from "@/lib/groupAppsByType";

function formatAppDate(dateStr) {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function AppListIcon({ app, iconSize, getImageUrl }) {
  if (app.image) {
    return (
      <img
        src={resolveAppIconSrc(app.image, getImageUrl)}
        alt=""
        className="rounded-3"
        style={{
          width: iconSize,
          height: iconSize,
          minWidth: iconSize,
          minHeight: iconSize,
          objectFit: "cover",
          flexShrink: 0,
          display: "block",
        }}
        {...appIconImgProps}
      />
    );
  }

  return (
    <div
      className="rounded-3 d-flex align-items-center justify-content-center text-white fw-bold"
      style={{
        width: iconSize,
        height: iconSize,
        minWidth: iconSize,
        minHeight: iconSize,
        flexShrink: 0,
        fontSize: iconSize >= 40 ? "18px" : "15px",
        background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
      }}
    >
      {(app.name || "A").charAt(0).toUpperCase()}
    </div>
  );
}

function AppListItem({ app, isSelected, onSelect, onEdit, canEdit, getImageUrl, compact }) {
  const iconSize = compact ? 36 : 44;
  const fontSize = compact ? "13px" : "14px";

  return (
    <div
      className="w-100 d-flex align-items-center rounded-3"
      style={{
        background: isSelected ? "rgba(72, 127, 255, 0.1)" : "transparent",
        transition: "background 0.2s ease",
      }}
      onMouseEnter={(e) => {
        if (!isSelected) e.currentTarget.style.background = "rgba(0,0,0,0.04)";
      }}
      onMouseLeave={(e) => {
        if (!isSelected) e.currentTarget.style.background = isSelected ? "rgba(72, 127, 255, 0.1)" : "transparent";
      }}
    >
      <div className="flex-shrink-0 ps-3 py-2">
        <AppListIcon app={app} iconSize={iconSize} getImageUrl={getImageUrl} />
      </div>
      <button
        type="button"
        onClick={() => onSelect(app)}
        className="flex-grow-1 d-flex align-items-center border-0 text-start bg-transparent min-w-0 py-2 pe-1"
        style={{ paddingLeft: "10px" }}
      >
        <div className="min-w-0 flex-grow-1">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <span className="fw-semibold text-primary-light text-truncate" style={{ fontSize }}>
              {app.name || "—"}
            </span>
            {isSelected && (
              <span
                className="badge rounded-pill flex-shrink-0"
                style={{ fontSize: "10px", background: "var(--bs-primary)", color: "#fff" }}
              >
                Current
              </span>
            )}
          </div>
          <div className="text-muted text-truncate" style={{ fontSize: "12px" }}>
            {app.packageName || "—"}
          </div>
          {!compact && app.createdAt && (
            <div className="text-muted" style={{ fontSize: "11px" }}>
              {formatAppDate(app.createdAt)}
            </div>
          )}
        </div>
      </button>
      <div
        className="d-flex align-items-center flex-shrink-0 pe-2"
        style={{ gap: "2px", minWidth: canEdit ? "56px" : isSelected ? "28px" : "0" }}
      >
        {canEdit && onEdit && (
          <button
            type="button"
            className="btn btn-link p-1 d-flex align-items-center justify-content-center"
            title="Edit workspace"
            aria-label={`Edit ${app.name || "workspace"}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onEdit(app);
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(72, 127, 255, 0.12)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "transparent";
            }}
            style={{ borderRadius: "8px", lineHeight: 0, width: 28, height: 28 }}
          >
            <Icon icon="mdi:pencil-outline" style={{ fontSize: "17px", color: "#64748b" }} />
          </button>
        )}
        {isSelected && (
          <span
            className="d-flex align-items-center justify-content-center flex-shrink-0"
            style={{ width: 28, height: 28 }}
            aria-hidden
          >
            <Icon icon="mdi:check-circle" className="text-primary" style={{ fontSize: "20px" }} />
          </span>
        )}
      </div>
    </div>
  );
}

const DROPDOWN_WIDTH = 340;
const DROPDOWN_PADDING = 12;

const AppSwitcherDropdown = () => {
  const getImageUrl = useImageUrl();
  const { mutate } = useAppList();
  const { selectedApp, setSelectedId, apps } = useApp();
  const { isAdmin } = useAuth() || {};
  const canCreateWorkspace = Boolean(isAdmin);
  const [open, setOpen] = useState(false);
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);
  const [dropdownStyle, setDropdownStyle] = useState({});
  const [expandedGroups, setExpandedGroups] = useState(() => new Set());
  const containerRef = useRef(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!appModalOpen) setEditingApp(null);
  }, [appModalOpen]);

  const appGroups = useMemo(() => groupAppsByType(apps), [apps]);
  const useGroupedView = appGroups.length > 1 || (appGroups.length === 1 && appGroups[0].key !== "__other__");

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  useEffect(() => {
    if (!open || !useGroupedView) return;
    const selectedKey = selectedApp ? groupKeyForApp(selectedApp) : null;
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (selectedKey) next.add(selectedKey);
      else if (appGroups[0]?.key) next.add(appGroups[0].key);
      return next;
    });
  }, [open, selectedApp, useGroupedView, appGroups]);

  useLayoutEffect(() => {
    if (!open || !containerRef.current || !dropdownRef.current) {
      setDropdownStyle({});
      return;
    }
    const trigger = containerRef.current.getBoundingClientRect();
    const viewW = typeof window !== "undefined" ? window.innerWidth : 1024;
    const viewH = typeof window !== "undefined" ? window.innerHeight : 768;
    const w = Math.min(DROPDOWN_WIDTH, viewW - DROPDOWN_PADDING * 2);
    let left = trigger.left;
    if (left + w > viewW - DROPDOWN_PADDING) left = viewW - w - DROPDOWN_PADDING;
    if (left < DROPDOWN_PADDING) left = DROPDOWN_PADDING;
    const top = trigger.bottom + 8;
    const maxHeight = viewH - top - DROPDOWN_PADDING;
    setDropdownStyle({
      position: "fixed",
      left: `${left}px`,
      top: `${top}px`,
      width: `${w}px`,
      maxWidth: "calc(100vw - 24px)",
      maxHeight: `${Math.max(280, maxHeight)}px`,
      zIndex: 1050,
    });
  }, [open]);

  const handleSelectApp = (app) => {
    setSelectedId(app._id);
    setOpen(false);
  };

  const openCreateAppModal = () => {
    setEditingApp(null);
    setAppModalOpen(true);
    setOpen(false);
  };

  const openEditAppModal = (app) => {
    setEditingApp(app);
    setAppModalOpen(true);
    setOpen(false);
  };

  const toggleGroup = (groupKey) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

  const displayName = selectedApp?.name || "Select app";
  const renderAppList = () => {
    if (apps.length === 0) {
      return (
        <div className="px-3 py-4 text-center text-muted small">
          {canCreateWorkspace
            ? "No apps yet. Create one from Manage Workspaces."
            : "No workspaces assigned to you."}
        </div>
      );
    }

    if (!useGroupedView) {
      return apps.map((app) => (
        <AppListItem
          key={app._id}
          app={app}
          isSelected={selectedApp?._id === app._id}
          onSelect={handleSelectApp}
          onEdit={openEditAppModal}
          canEdit={canCreateWorkspace}
          getImageUrl={getImageUrl}
        />
      ));
    }

    return appGroups.map((group) => {
      const isExpanded = expandedGroups.has(group.key);
      return (
        <div key={group.key} className="mb-1">
          <button
            type="button"
            className="w-100 d-flex align-items-center justify-content-between gap-2 px-3 py-2 rounded-3 border-0 text-start"
            style={{ background: "rgba(0,0,0,0.03)" }}
            onClick={() => toggleGroup(group.key)}
          >
            <div className="d-flex align-items-center gap-2 min-w-0">
              <Icon
                icon={isExpanded ? "mdi:chevron-down" : "mdi:chevron-right"}
                style={{ fontSize: "18px", color: "#64748b", flexShrink: 0 }}
              />
              <span className="fw-semibold text-truncate" style={{ fontSize: "13px", color: "#334155" }}>
                {group.label}
              </span>
              <span
                className="badge rounded-pill flex-shrink-0"
                style={{ fontSize: "10px", background: "rgba(72, 127, 255, 0.12)", color: "#487FFF" }}
              >
                {group.apps.length}
              </span>
            </div>
          </button>
          {isExpanded && (
            <div className="ps-2 pt-1">
              {group.apps.map((app) => (
                <AppListItem
                  key={app._id}
                  app={app}
                  isSelected={selectedApp?._id === app._id}
                  onSelect={handleSelectApp}
                  onEdit={openEditAppModal}
                  canEdit={canCreateWorkspace}
                  getImageUrl={getImageUrl}
                  compact
                />
              ))}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="position-relative app-switcher-wrap" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="d-flex align-items-center gap-2 px-2 px-sm-3 py-2 rounded-3 border app-switcher-trigger"
        style={{
          minWidth: "120px",
          maxWidth: "min(260px, calc(100vw - 140px))",
          width: "100%",
          justifyContent: "space-between",
          borderColor: "var(--bs-border-color, rgba(0,0,0,0.12))",
          background: "var(--bs-body-bg, #fff)",
          transition: "border-color 0.2s, box-shadow 0.2s",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = "var(--bs-primary, #487FFF)";
          e.currentTarget.style.boxShadow = "0 0 0 1px var(--bs-primary, #487FFF)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = "var(--bs-border-color, rgba(0,0,0,0.12))";
          e.currentTarget.style.boxShadow = "none";
        }}
      >
        <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1">
          <div className="flex-shrink-0">
            <AppListIcon app={selectedApp || { name: displayName }} iconSize={28} getImageUrl={getImageUrl} />
          </div>
          <div className="min-w-0 text-start flex-grow-1">
            <div className="text-muted small text-truncate" style={{ fontSize: "10px", lineHeight: 1.2 }}>
              Current app
            </div>
            <span className="fw-semibold text-primary-light text-truncate d-block" style={{ fontSize: "13px" }}>
              {displayName}
            </span>
          </div>
        </div>
        <Icon
          icon={open ? "mdi:chevron-up" : "mdi:chevron-down"}
          className="icon flex-shrink-0 text-muted"
          style={{ fontSize: "20px" }}
        />
      </button>

      {open && (
        <div
          ref={dropdownRef}
          className="rounded-3 shadow-lg border overflow-hidden app-switcher-dropdown"
          style={{
            position: "fixed",
            left: 0,
            top: 0,
            visibility: dropdownStyle.left != null ? "visible" : "hidden",
            ...dropdownStyle,
            backgroundColor: "var(--bs-body-bg, #fff)",
            borderColor: "rgba(0,0,0,0.08)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div className="px-3 py-2 border-bottom" style={{ borderColor: "rgba(0,0,0,0.06)", flexShrink: 0 }}>
            <span className="small fw-semibold text-muted">Switch workspace</span>
          </div>
          <div className="p-2 flex-grow-1 overflow-y-auto" style={{ minHeight: "120px" }}>
            {renderAppList()}
          </div>
          <div className="border-top p-2" style={{ borderColor: "rgba(0,0,0,0.06)" }}>
            {canCreateWorkspace && (
              <button
                type="button"
                className="d-flex align-items-center gap-3 px-3 py-2 rounded-3 text-body w-100 border-0 bg-transparent text-start"
                style={{ transition: "background 0.2s ease" }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(0,0,0,0.04)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                onClick={() => openCreateAppModal()}
              >
                <Icon icon="ic:baseline-plus" className="icon text-lg text-primary" />
                <span className="fw-medium">Create Workspace</span>
              </button>
            )}
            <button
              type="button"
              className="d-flex align-items-center gap-3 px-3 py-2 rounded-3 text-body w-100 border-0 bg-transparent text-start"
              style={{ transition: "background 0.2s ease" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(0,0,0,0.04)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              onClick={() => { setOpen(false); setManageModalOpen(true); }}
            >
              <Icon icon="mdi:cog-outline" className="icon text-lg text-primary" />
              <span className="fw-medium">Manage Workspaces</span>
            </button>
          </div>
        </div>
      )}

      <ManageWorkspacesModal
        open={manageModalOpen}
        onClose={() => setManageModalOpen(false)}
      />

      <AddEditAppModel
        open={appModalOpen}
        setOpen={setAppModalOpen}
        rowData={editingApp || {}}
        setRowData={() => {}}
        isEdit={Boolean(editingApp?._id)}
        fetchData={mutate}
      />
    </div>
  );
};

export default AppSwitcherDropdown;
