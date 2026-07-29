"use client";

import { Icon } from "@iconify/react";
import Link from "next/link";

const LatestRegisteredOne = ({ analyticsData }) => {
  const categories = analyticsData?.topCategories || [];
  const filters = analyticsData?.topFilters || [];

  return (
    <div className="col-xxl-9 col-xl-12">
      <div className="card h-100">
        <div className="card-body p-24">
          {/* Tab Header */}
          <div className="d-flex flex-wrap align-items-center gap-1 justify-content-between mb-16">
            <ul
              className="nav border-gradient-tab nav-pills mb-0"
              id="pills-tab"
              role="tablist"
            >
              {/* Latest Categories Tab */}
              <li className="nav-item" role="presentation">
                <button
                  className="nav-link d-flex align-items-center active"
                  id="pills-category-list-tab"
                  data-bs-toggle="pill"
                  data-bs-target="#pills-category-list"
                  type="button"
                  role="tab"
                  aria-controls="pills-category-list"
                  aria-selected="true"
                >
                  Top Categories
                  <span className="text-sm fw-semibold py-6 px-12 bg-neutral-500 rounded-pill text-white line-height-1 ms-12 notification-alert">
                    {(categories?.length > 0 && categories?.length) || 0}
                  </span>
                </button>
              </li>

              {/* Latest Filters Tab */}
              <li className="nav-item" role="presentation">
                <button
                  className="nav-link d-flex align-items-center"
                  id="pills-filter-list-tab"
                  data-bs-toggle="pill"
                  data-bs-target="#pills-filter-list"
                  type="button"
                  role="tab"
                  aria-controls="pills-filter-list"
                  aria-selected="false"
                  tabIndex={-1}
                >
                  Top Filters
                  <span className="text-sm fw-semibold py-6 px-12 bg-neutral-500 rounded-pill text-white line-height-1 ms-12 notification-alert">
                    {(filters?.length > 0 && filters?.length) || 0}
                  </span>
                </button>
              </li>
            </ul>
            <Link
              href="/category-list"
              className="text-primary-600 hover-text-primary d-flex align-items-center gap-1"
            >
              View All
              <Icon icon="solar:alt-arrow-right-linear" className="icon" />
            </Link>
          </div>

          {/* Tab Content */}
          <div className="tab-content" id="pills-tabContent">
            {/* Latest Categories Section */}
            <div
              className="tab-pane fade show active"
              id="pills-category-list"
              role="tabpanel"
              aria-labelledby="pills-category-list-tab"
              tabIndex={0}
            >
              <div className="table-responsive scroll-sm">
                <table className="table bordered-table sm-table mb-0">
                  <thead>
                    <tr>
                      <th scope="col">Categorie Name</th>
                      <th scope="col">Usage</th>
                      <th scope="col" className="text-center" style={{ paddingLeft: "20px", paddingRight: "20px" }}>
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories?.length > 0 &&
                      categories?.map((category) => (
                        <tr key={category._id}>
                          <td>{category.name}</td>
                          <td>{category.faceSwapUsageCount}</td>
                          <td className="text-center" style={{ paddingLeft: "20px", paddingRight: "20px" }}>
                            <span
                              className={`px-24 py-4 rounded-pill fw-medium text-sm ${
                                category.isEnable
                                  ? "bg-success-focus text-success-main"
                                  : "bg-danger-focus text-danger-main"
                              }`}
                            >
                              {category.isEnable ? "Active" : "Inactive"}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Latest Filters Section */}
            <div
              className="tab-pane fade"
              id="pills-filter-list"
              role="tabpanel"
              aria-labelledby="pills-filter-list-tab"
              tabIndex={0}
            >
              <div className="table-responsive scroll-sm">
                <table className="table bordered-table sm-table mb-0">
                  <thead>
                    <tr>
                      <th scope="col">Filter Name</th>
                      <th scope="col">Usage</th>
                      <th scope="col" className="text-center" style={{ paddingLeft: "20px", paddingRight: "20px" }}>
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filters?.length > 0 &&
                      filters?.map((filter) => (
                        <tr key={filter._id}>
                          <td>
                            <div className="d-flex align-items-center">
                              <div className="w-40-px h-40-px rounded-circle flex-shrink-0 me-12 overflow-hidden">
                                <img
                                  src={filter.image}
                                  alt={filter.name}
                                  style={{
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                  }}
                                />
                              </div>
                              <div className="flex-grow-1">
                                <h6 className="text-md mb-0 fw-medium">
                                  {filter.categoryName}
                                </h6>
                                <span className="text-sm text-secondary-light fw-medium">
                                  {filter.name}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td>{filter.faceSwapUsageCount}</td>
                          <td className="text-center" style={{ paddingLeft: "20px", paddingRight: "20px" }}>
                            <span
                              className={`px-24 py-4 rounded-pill fw-medium text-sm ${
                                filter.isEnable
                                  ? "bg-success-focus text-success-main"
                                  : "bg-danger-focus text-danger-main"
                              }`}
                            >
                              {filter.isEnable ? "Active" : "Inactive"}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LatestRegisteredOne;
