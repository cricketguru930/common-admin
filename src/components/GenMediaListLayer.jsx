"use client";

import axiosInstance from "@/axiosInstance/axiosInstance";
import { Icon } from "@iconify/react/dist/iconify.js";
import moment from "moment";
import { useEffect, useMemo, useState, useRef } from "react";
import Swal from "sweetalert2";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Pagination from "./common/Pagination";
import toast from "react-hot-toast";
import useGenMediaList from "@/hook/useGenMediaList";
import dynamic from "next/dynamic";
import { validateDateRange } from "@/lib/validateDateRange";
import { useImageUrl } from "@/lib/imageUtils";
import ImageDetails from "./model/ImageDetails";

const DateRangePicker = dynamic(
  () => import("./child/DateRangePicker"),
  {
    ssr: false,
  }
);

const INITIAL_DATE_DATA = {
  startDate: "",
  endDate: "",
};

const GenMediaListLayer = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const getImageUrl = useImageUrl();
  const [selectedImage, setSelectedImage] = useState(null);

  // Initialize state from URL params
  const [sortState, setSortState] = useState({
    field: searchParams.get("sortField") || null,
    order: searchParams.get("sortOrder") || null,
  });
  const [currentPage, setCurrentPage] = useState(
    parseInt(searchParams.get("page")) || 1
  );
  const [pageSize, setPageSize] = useState(
    parseInt(searchParams.get("pageSize")) || 10
  );
  const [searchTerm, setSearchTerm] = useState(
    searchParams.get("search") || ""
  );
  const [debouncedSearch, setDebouncedSearch] = useState(
    searchParams.get("search") || ""
  );
  const [date, setDate] = useState({
    startDate: searchParams.get("startDate") || "",
    endDate: searchParams.get("endDate") || "",
  });

  const isInitialMount = useRef(true);

  // Update URL params when state changes
  useEffect(() => {
    const params = new URLSearchParams();
    
    if (currentPage > 1) params.set("page", currentPage.toString());
    if (pageSize !== 10) params.set("pageSize", pageSize.toString());
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (date.startDate) params.set("startDate", date.startDate);
    if (date.endDate) params.set("endDate", date.endDate);
    if (sortState.field) params.set("sortField", sortState.field);
    if (sortState.order) params.set("sortOrder", sortState.order);

    const queryString = params.toString();
    const currentQuery = searchParams.toString();
    
    // Only update URL if it's different to avoid infinite loops
    if (queryString !== currentQuery) {
      const newUrl = queryString ? `/genmedia-list?${queryString}` : "/genmedia-list";
      router.replace(newUrl, { scroll: false });
    }
  }, [currentPage, pageSize, debouncedSearch, date.startDate, date.endDate, sortState.field, sortState.order, router, searchParams]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      // Only reset page if user is typing (not on initial mount or when coming back)
      if (!isInitialMount.current && searchTerm !== debouncedSearch) {
        setCurrentPage(1);
      }
    }, 500);

    return () => {
      clearTimeout(handler);
    };
  }, [searchTerm]);

  // Mark initial mount as complete after first render
  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const sortObject = useMemo(() => {
    if (!sortState.field || !sortState.order) return null;

    return {
      [sortState.field]: sortState.order === "asc" ? 1 : -1,
    };
  }, [sortState]);

  const start = moment(date.startDate).format("YYYY-MM-DD");
  const end = moment(date.endDate).format("YYYY-MM-DD");

  const formattedDateData =
    start === end ? { startDate: start } : { startDate: start, endDate: end };

  const dateParams = validateDateRange(date) ? formattedDateData : {};

  const { data, error, isLoading, mutate } = useGenMediaList(
    currentPage,
    pageSize,
    sortObject,
    debouncedSearch,
    dateParams
  );

  useEffect(() => {
    if (error) toast.error("Failed to fetch GenMedia");
  }, [error]);

  const handleSort = (field) => {
    setSortState((prev) => {
      if (prev.field === field) {
        // Cycle through asc → desc → null → asc...
        const nextOrder =
          prev.order === "asc" ? "desc" : prev.order === "desc" ? null : "asc";
        return { field: nextOrder ? field : null, order: nextOrder };
      }
      return { field, order: "asc" };
    });
  };

  const handleImageClick = (imageData) => {
    setSelectedImage({
      userImage: imageData.userImage,
      referenceImage: imageData.referenceImage,
      generatedImage: imageData.generatedImage,
      taskId: imageData.taskId,
      createdAt: imageData.createdAt,
      status: imageData.status,
      usedCreditPoints: imageData.usedCreditPoints,
    });
  };

  const handleCloseModal = () => {
    setSelectedImage(null);
  };

  const genMediaList = data?.genMedia_data || [];
  const totalCount = data?.pagination?.total || 0;

  return (
    <div className="card h-100 p-0 radius-12">
      <div className="w-100 card-header border-bottom bg-base py-16 px-24 d-flex align-items-center gap-3 justify-content-between">
        <div className="navbar-search w-100">
          <input
            type="text"
            name="search"
            placeholder="Search by task ID, user ID, or status"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Icon icon="ion:search-outline" className="icon" />
        </div>
        <div className="w-100">
          <DateRangePicker date={date} setDate={setDate} />
        </div>
      </div>
      <div className="card-body p-24">
        <div className="table-responsive scroll-sm">
          <table className="table bordered-table sm-table mb-0">
            <colgroup>
              <col style={{ width: "120px" }} />
              <col style={{ width: "150px" }} />
              <col style={{ width: "140px" }} />
              <col style={{ width: "150px" }} />
              <col style={{ width: "150px" }} />
              <col style={{ width: "150px" }} />
              <col style={{ width: "120px" }} />
              <col style={{ width: "120px" }} />
              <col style={{ width: "130px" }} />
            </colgroup>

            <thead>
              <tr>
                <th
                  scope="col"
                  style={{ cursor: "pointer", minWidth: "150px" }}
                  onClick={() => handleSort("createdAt")}
                  className="d-flex align-items-center gap-2"
                >
                  Created Date
                  {sortState.field === "createdAt" ? (
                    sortState.order === "asc" ? (
                      <Icon icon="mdi:chevron-up" />
                    ) : (
                      <Icon icon="mdi:chevron-down" />
                    )
                  ) : (
                    <Icon icon="mdi:chevron-up-down" />
                  )}
                </th>
                <th scope="col">Task ID</th>
                <th scope="col">Category / source</th>
                <th scope="col">User Image</th>
                <th scope="col">Reference Image</th>
                <th scope="col">Generated Image</th>
                <th scope="col">Credit Points</th>
                <th scope="col" className="text-center">Status</th>
                <th scope="col" className="text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan="9" className="text-center">
                    Loading...
                  </td>
                </tr>
              ) : genMediaList.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center">
                    No GenMedia found
                  </td>
                </tr>
              ) : (
                genMediaList.map((item) => {
                  const sourceLabel =
                    item.mediaSourceLabel ||
                    item.categoryName ||
                    item.filterName ||
                    "Custom face swap";
                  return (
                  <tr key={item._id}>
                    <td>{moment(item.createdAt).format("DD MMM YYYY")}</td>
                    <td>
                      <span className="text-md text-secondary-light">
                        {item.taskId || "N/A"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`text-md fw-medium ${sourceLabel === "Custom face swap" ? "text-warning-600" : "text-primary-600"}`}
                        title={sourceLabel === "Custom face swap" ? "Not tied to an app category" : "Catalog category or filter"}
                      >
                        {sourceLabel}
                      </span>
                    </td>
                    <td>
                      {item.userImage ? (
                        <img
                          src={getImageUrl(item.userImage)}
                          alt="User"
                          className="rounded"
                          style={{
                            width: "60px",
                            height: "60px",
                            objectFit: "cover",
                            cursor: "pointer",
                          }}
                          onClick={() => handleImageClick(item)}
                        />
                      ) : (
                        <span className="text-muted">N/A</span>
                      )}
                    </td>
                    <td>
                      {item.referenceImage ? (
                        <img
                          src={getImageUrl(item.referenceImage)}
                          alt="Reference"
                          className="rounded"
                          style={{
                            width: "60px",
                            height: "60px",
                            objectFit: "cover",
                            cursor: "pointer",
                          }}
                          onClick={() => handleImageClick(item)}
                        />
                      ) : (
                        <span className="text-muted">N/A</span>
                      )}
                    </td>
                    <td>
                      {item.generatedImage ? (
                        <img
                          src={getImageUrl(item.generatedImage)}
                          alt="Generated"
                          className="rounded"
                          style={{
                            width: "60px",
                            height: "60px",
                            objectFit: "cover",
                            cursor: "pointer",
                          }}
                          onClick={() => handleImageClick(item)}
                        />
                      ) : (
                        <span className="text-muted">N/A</span>
                      )}
                    </td>
                    <td>
                      <span className="text-md text-secondary-light">
                        {item.usedCreditPoints || 0}
                      </span>
                    </td>
                    <td className="text-center">
                      <span
                        className={`px-16 py-4 radius-4 fw-medium text-sm ${
                          item.status === "completed"
                            ? "bg-success-focus text-success-600 border border-success-main"
                            : item.status === "processing"
                            ? "bg-warning-focus text-warning-600 border border-warning-main"
                            : "bg-danger-focus text-danger-600 border border-danger-main"
                        }`}
                      >
                        {item.status || "N/A"}
                      </span>
                    </td>
                    <td className="text-center">
                      <div className="d-flex align-items-center justify-content-center gap-2">
                        <button
                          className="bg-info-focus text-info-600 w-40-px h-40-px d-flex justify-content-center align-items-center rounded-circle border-0"
                          onClick={() => handleImageClick(item)}
                          title="View Details"
                        >
                          <Icon icon="majesticons:eye-line" className="icon text-xl" />
                        </button>
                        {(item.createdBy || item.userId) && (
                          <Link
                            href={`/user-details/${item.createdBy || item.userId}?returnTo=${encodeURIComponent("/genmedia-list")}`}
                            className="w-40-px h-40-px d-flex justify-content-center align-items-center rounded-circle border-0 text-decoration-none text-white"
                            style={{ background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)" }}
                            title="View User Profile"
                          >
                            <Icon icon="mdi:account" className="icon text-xl" />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="d-flex align-items-center justify-content-end flex-wrap gap-2 mt-24">
          {/* PageSize Selector */}
          <div className="d-flex align-items-center gap-2">
            <label htmlFor="pageSize">Show</label>
            <select
              id="pageSize"
              className="form-select"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1); // reset to page 1 when pageSize changes
              }}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>

          <Pagination
            currentPage={currentPage}
            totalCount={totalCount}
            pageSize={pageSize}
            onPageChange={(page) => setCurrentPage(page)}
          />
        </div>
      </div>

      {/* Image Details Modal */}
      <ImageDetails
        selectedImage={selectedImage}
        handleCloseModal={handleCloseModal}
      />
    </div>
  );
};

export default GenMediaListLayer;

