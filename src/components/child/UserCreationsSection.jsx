"use client";

import { useState } from "react";
import { Icon } from "@iconify/react/dist/iconify.js";
import UserImagesSection from "@/components/child/UserImagesSection";
import UserGenMediaKindSection from "@/components/child/UserGenMediaKindSection";

/** Same order/labels as Gen Media dashboard sub-tabs. */
const CREATION_MEDIA_TABS = [
  { id: "image", label: "Image face swap", icon: "mdi:image-multiple-outline" },
  { id: "video", label: "Video face swap", icon: "mdi:video-outline" },
  { id: "kissing", label: "Kissing", icon: "mdi:heart-outline" },
];

/**
 * User profile "Creation" tab: one sub-tab at a time (Gen Media–style pill bar).
 */
const UserCreationsSection = ({ userId, packageName }) => {
  const [creationSubTab, setCreationSubTab] = useState("image");

  return (
    <div className="user-creations-tab">
      <div
        className="d-flex flex-wrap gap-2 p-2 mb-4 rounded-3"
        style={{ background: "#F3F4F6", border: "1px solid #E5E7EB" }}
        role="tablist"
        aria-label="Creation type"
      >
        {CREATION_MEDIA_TABS.map((t) => {
          const active = creationSubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCreationSubTab(t.id)}
              className="btn btn-sm d-inline-flex align-items-center gap-2 border-0"
              style={{
                borderRadius: 10,
                fontWeight: 600,
                fontSize: "0.8125rem",
                padding: "10px 16px",
                color: active ? "#fff" : "#4B5563",
                background: active
                  ? "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)"
                  : "transparent",
                boxShadow: active ? "0 4px 12px rgba(72, 127, 255, 0.35)" : "none",
              }}
            >
              <Icon icon={t.icon} style={{ fontSize: "18px" }} />
              {t.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={CREATION_MEDIA_TABS.find((t) => t.id === creationSubTab)?.label}>
        {creationSubTab === "image" && (
          <UserImagesSection userId={userId} suppressTitleBar />
        )}
        {creationSubTab === "video" && (
          <UserGenMediaKindSection
            userId={userId}
            packageName={packageName}
            kind="video"
            title="Video face swap"
            icon="mdi:video-outline"
            emptyHint="No video face swaps for this user (in the admin list time window and selected app)."
            suppressTitleBar
          />
        )}
        {creationSubTab === "kissing" && (
          <UserGenMediaKindSection
            userId={userId}
            packageName={packageName}
            kind="kissing"
            title="Kissing"
            icon="mdi:heart-outline"
            emptyHint="No Kissing videos for this user (in the admin list time window and selected app)."
            suppressTitleBar
          />
        )}
      </div>
    </div>
  );
};

export default UserCreationsSection;
