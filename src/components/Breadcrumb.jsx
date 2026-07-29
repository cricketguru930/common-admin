"use client";
import React from "react";
import { Icon } from "@iconify/react";
import Link from "next/link";
const Breadcrumb = ({ title, rightAction }) => {
  return (
    <div className="d-flex flex-column flex-sm-row flex-wrap align-items-start align-items-sm-center justify-content-between gap-2 gap-sm-3 mb-3 mb-md-4 breadcrumb-wrap">
      <h6 className="fw-semibold mb-0">Dashboard</h6>
      <div className="d-flex align-items-center gap-2 gap-sm-3 flex-wrap min-w-0">
        {rightAction}
        <ul className="d-flex align-items-center gap-2 mb-0 flex-wrap breadcrumb-nav">
          <li className="fw-medium">
            <Link
              href="/"
              className="d-flex align-items-center gap-1 hover-text-primary"
            >
              <Icon
                icon="solar:home-smile-angle-outline"
                className="icon text-lg flex-shrink-0"
              />
              Dashboard
            </Link>
          </li>
          <li className="flex-shrink-0"> - </li>
          <li className="fw-medium">{title}</li>
        </ul>
      </div>
    </div>
  );
};

export default Breadcrumb;
