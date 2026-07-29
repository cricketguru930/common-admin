"use client";

import React, { useState } from "react";
import { Icon } from "@iconify/react";
import { useApp } from "@/context/AppContext";
import useAppList from "@/hook/useAppList";
import EditCreditPointsModel from "../model/EditCreditPointsModel";

const CreditPointsHeaderWidget = () => {
  const { selectedApp } = useApp();
  const { mutate: mutateAppList } = useAppList();
  const [editing, setEditing] = useState(false);

  const creditPoints = selectedApp?.creditPoints ?? 0;
  const appId = selectedApp?._id;
  const appName = selectedApp?.name || selectedApp?.packageName || "this app";

  if (!selectedApp) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="d-flex align-items-center gap-2 rounded-pill border-0 px-3 py-2 text-decoration-none text-start"
        style={{
          background: "linear-gradient(135deg, rgba(251, 191, 36, 0.18) 0%, rgba(245, 158, 11, 0.12) 100%)",
          border: "1px solid rgba(251, 191, 36, 0.4)",
          boxShadow: "0 2px 8px rgba(251, 191, 36, 0.2)",
          transition: "all 0.2s ease",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "translateY(-1px)";
          e.currentTarget.style.boxShadow = "0 4px 12px rgba(251, 191, 36, 0.3)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "translateY(0)";
          e.currentTarget.style.boxShadow = "0 2px 8px rgba(251, 191, 36, 0.2)";
        }}
        title="Default signup credits — click to edit"
      >
        <div
          className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 text-white"
          style={{
            width: "32px",
            height: "32px",
            background: "linear-gradient(145deg, #f59e0b 0%, #d97706 100%)",
            boxShadow: "0 2px 6px rgba(217, 119, 6, 0.4)",
          }}
        >
          <Icon icon="mdi:star" style={{ fontSize: "18px" }} />
        </div>
        <div className="d-flex flex-column align-items-start min-w-0">
          <span className="fw-bold lh-1 d-flex align-items-baseline" style={{ fontSize: "16px", lineHeight: "1.2" }}>
            <span style={{ color: "#b45309" }}>{creditPoints}</span>
            <span className="fw-normal text-muted ms-1" style={{ fontSize: "11px" }}>pts</span>
          </span>
          <span className="text-muted" style={{ fontSize: "10px", lineHeight: "1.2" }}>
            Signup reward
          </span>
        </div>
        <Icon
          icon="lucide:edit-2"
          className="flex-shrink-0 text-muted"
          style={{ fontSize: "14px", opacity: 0.8 }}
        />
      </button>

      <EditCreditPointsModel
        open={editing}
        setOpen={setEditing}
        creditPoints={creditPoints}
        appId={appId}
        appName={appName}
        fetchData={mutateAppList}
      />
    </>
  );
};

export default CreditPointsHeaderWidget;
