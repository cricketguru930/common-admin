import { useMemo } from "react";
import { useDebounce } from "@/hook/useDebounce";
import Fuse from "fuse.js";
import _ from "lodash";
import useFaceSwapStore from "@/store/faceSwapStore";
import moment from "moment";

/**
 * Custom hook for filtering, sorting, and searching faceSwap data
 * Uses Zustand store data and applies filters client-side
 */
export const useFaceSwapFilters = ({
  searchQuery = "",
  dateFilter = null, // 'today', 'yesterday', 'custom', or null
  customDateRange = null, // number of days (e.g., 20 for last 20 days)
  sortOrder = "desc", // 'asc' or 'desc'
  uniqueOnly = false, // Show only unique userImages
}) => {
  const { allData } = useFaceSwapStore();
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // Fuse.js configuration for fuzzy search
  const fuseOptions = {
    keys: [
      "taskId",
      "userId",
      "status",
      "type",
      "referenceImage",
      "userImage",
      "generatedImage",
    ],
    threshold: 0.3, // 0.0 = perfect match, 1.0 = match anything
    includeScore: true,
  };

  const filteredData = useMemo(() => {
    let result = [...allData];

    // Apply date filter
    if (dateFilter === "today") {
      const today = moment().startOf("day");
      const endOfToday = moment().endOf("day");
      result = result.filter((item) => {
        const itemDate = moment(item.createdAt);
        return itemDate.isSameOrAfter(today) && itemDate.isSameOrBefore(endOfToday);
      });
    } else if (dateFilter === "yesterday") {
      const yesterdayStart = moment().subtract(1, "day").startOf("day");
      const yesterdayEnd = moment().subtract(1, "day").endOf("day");
      result = result.filter((item) => {
        const itemDate = moment(item.createdAt);
        return itemDate.isSameOrAfter(yesterdayStart) && itemDate.isSameOrBefore(yesterdayEnd);
      });
    } else if (dateFilter === "custom" && customDateRange && typeof customDateRange === "number" && customDateRange > 0) {
      // Calculate date range from number of days
      const endDate = moment().endOf("day"); // Today end of day
      const startDate = moment().subtract(customDateRange - 1, "days").startOf("day"); // N days ago start of day
      result = result.filter((item) => {
        const itemDate = moment(item.createdAt);
        return itemDate.isSameOrAfter(startDate) && itemDate.isSameOrBefore(endDate);
      });
    }

    // Apply search filter using Fuse.js
    if (debouncedSearchQuery.trim()) {
      const fuse = new Fuse(result, fuseOptions);
      const searchResults = fuse.search(debouncedSearchQuery);
      result = searchResults.map((item) => item.item);
    }

    // Apply unique filter (must be applied after other filters)
    if (uniqueOnly) {
      const seenUserImages = new Set();
      result = result.filter((item) => {
        if (seenUserImages.has(item.userImage)) {
          return false;
        }
        seenUserImages.add(item.userImage);
        return true;
      });
    }

    // Apply sorting
    result = _.orderBy(
      result,
      [(item) => new Date(item.createdAt)],
      [sortOrder === "asc" ? "asc" : "desc"]
    );

    return result;
  }, [
    allData,
    dateFilter,
    customDateRange,
    debouncedSearchQuery,
    sortOrder,
    uniqueOnly,
  ]);

  // Calculate unique userImages count from filtered data
  const uniqueUserImagesCount = useMemo(() => {
    const uniqueUserImages = new Set(
      filteredData.map((item) => item.userImage)
    );
    return uniqueUserImages.size;
  }, [filteredData]);

  return {
    filteredData,
    totalCount: filteredData.length,
    uniqueUserImagesCount,
  };
};

