"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import ActivityListLayer from "@/components/ActivityListLayer";
import ActivityAnalyticsLayer from "@/components/ActivityAnalyticsLayer";

const TABS = [
  { id: "current", label: "Current", icon: "solar:history-outline" },
  { id: "analytics", label: "Analytics", icon: "solar:chart-2-bold-duotone" },
];

const ActivityPageTabs = () => {
  const [activeTab, setActiveTab] = useState("current");

  return (
    <div className="activity-page-tabs">
      <div className="d-flex border rounded-3 overflow-hidden mb-4" style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0" }}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`flex-grow-1 py-3 px-4 fw-semibold border-0 d-flex align-items-center justify-content-center gap-2 text-decoration-none ${activeTab === tab.id ? "bg-primary text-white" : "bg-transparent text-dark"}`}
            style={{ fontSize: "0.95rem" }}
            onClick={() => setActiveTab(tab.id)}
            role="tab"
            aria-selected={activeTab === tab.id}
          >
            <Icon icon={tab.icon} style={{ fontSize: "1.25rem" }} />
            {tab.label}
          </button>
        ))}
      </div>
      {activeTab === "current" && <ActivityListLayer />}
      {activeTab === "analytics" && <ActivityAnalyticsLayer />}
    </div>
  );
};

export default ActivityPageTabs;
