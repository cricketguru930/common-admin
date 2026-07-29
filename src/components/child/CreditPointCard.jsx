"use client";

import React, { useState } from "react";
import { Icon } from "@iconify/react";
import { useApp } from "@/context/AppContext";
import useAppList from "@/hook/useAppList";
import EditCreditPointsModel from "../model/EditCreditPointsModel";

const CreditPointCard = () => {
  const { selectedApp } = useApp();
  const { mutate: mutateAppList } = useAppList();
  const [editing, setEditing] = useState(false);

  const creditPoints = selectedApp?.creditPoints ?? 0;
  const appId = selectedApp?._id;
  const appName = selectedApp?.name || selectedApp?.packageName || "this app";

  if (!selectedApp) {
    return (
      <div className="col-12 col-md-6 col-lg-4">
        <div className="card shadow-none border h-100 radius-12">
          <div className="card-body p-0">
            <div className="d-flex align-items-center gap-3 p-20">
              <div
                className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                style={{ width: "44px", height: "44px", background: "#f1f5f9" }}
              >
                <Icon icon="mdi:wallet-outline" className="text-muted" style={{ fontSize: "22px" }} />
              </div>
              <div className="min-w-0">
                <p className="fw-semibold text-primary-light mb-0">Default signup credits</p>
                <p className="text-muted small mb-0">Select an app to view and edit</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="col-12 col-md-6 col-lg-4">
        <div className="card shadow-none border h-100 radius-12 overflow-hidden">
          {/* Header: rounded icon + title + edit button */}
          <div className="d-flex align-items-center justify-content-between gap-2 p-16 border-bottom bg-light">
            <div className="d-flex align-items-center gap-3 min-w-0">
              <div
                className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 text-white"
                style={{
                  width: "40px",
                  height: "40px",
                  background: "linear-gradient(135deg, #487fff 0%, #5b6cf9 100%)",
                  boxShadow: "0 2px 8px rgba(72, 127, 255, 0.35)",
                }}
              >
                <Icon icon="mdi:account-plus-outline" style={{ fontSize: "20px" }} />
              </div>
              <div className="min-w-0">
                <p className="fw-semibold text-primary-light mb-0 text-truncate">Default signup credits</p>
                <p className="text-muted small mb-0 text-truncate">For: {appName}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="btn btn-sm btn-light rounded-circle flex-shrink-0 d-flex align-items-center justify-content-center"
              style={{ width: "36px", height: "36px" }}
              title="Edit default credits"
            >
              <Icon icon="lucide:edit" style={{ fontSize: "16px" }} />
            </button>
          </div>
          {/* Body: value */}
          <div className="card-body p-20">
            <p className="text-muted small mb-2">Credits given to new users when they register</p>
            <div className="d-flex align-items-baseline gap-2">
              <span className="fw-bold text-primary" style={{ fontSize: "26px" }}>
                {creditPoints}
              </span>
              <span className="text-muted small">points</span>
            </div>
          </div>
        </div>
      </div>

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

export default CreditPointCard;
