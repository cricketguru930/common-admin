"use client";

import { Icon } from "@iconify/react";
import Link from "next/link";

const TopPerformerOne = ({ users }) => {
  return (
    <div className="col-xxl-3 col-xl-12">
      <div className="card h-100">
        <div className="card-body">
          <div className="d-flex align-items-center flex-wrap gap-2 justify-content-between">
            <h6 className="mb-2 fw-bold text-lg mb-0">Top Users</h6>
            <Link
              href="/users-list"
              className="text-primary-600 hover-text-primary d-flex align-items-center gap-1"
            >
              View All
              <Icon icon="solar:alt-arrow-right-linear" className="icon" />
            </Link>
          </div>
          <div className="mt-32">
            {users?.length > 0 &&
              users?.map((user) => (
                <div
                  key={user._id}
                  className="d-flex align-items-center justify-content-between gap-3 mb-24"
                >
                  <div className="d-flex align-items-center">
                    <img
                      src={`https://img.icons8.com/clouds/100/000000/user.png`}
                      alt=""
                      className="w-40-px h-40-px rounded-circle flex-shrink-0 me-12 overflow-hidden"
                    />
                    <div className="flex-grow-1">
                      <h6 className="text-md mb-0 fw-medium">
                        Location:
                        {user.location && user.location !== null
                          ? user.location
                          : "N/A"}
                      </h6>
                      <span className="text-sm text-secondary-light fw-medium">
                        Credit Point: {user.creditPoints || 0}
                      </span>
                    </div>
                  </div>
                  <span className="text-primary-light text-md fw-medium">
                    Usage: {user.faceSwapImages || 0}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TopPerformerOne;
