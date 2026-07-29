"use client";

import { useState } from "react";
import axiosInstance from "@/axiosInstance/axiosInstance";
import TopCountries from "./child/TopCountries";
import UnitCountOne from "./child/UnitCountOne";
import useSWR from "swr";
import LatestRegisteredOne from "./child/LatestRegisteredOne";
import TopPerformerOne from "./child/TopPerformerOne";
import UserCountGraph from "./child/UserCountGraph";
import ActivityLineChartWidget from "./child/ActivityLineChartWidget";
import { useApp } from "@/context/AppContext";

const topAnalyticsFetcher = (url, packageName, topCountriesRange, topCountriesDays) => {
  const params = new URLSearchParams();
  if (packageName) params.set("packageName", packageName);
  if (topCountriesRange && topCountriesRange !== "all") {
    params.set("topCountriesRange", topCountriesRange);
    if (
      (topCountriesRange === "lastN" || topCountriesRange === "lastndays") &&
      topCountriesDays != null
    ) {
      params.set("topCountriesDays", String(topCountriesDays));
    }
  }
  const qs = params.toString();
  return axiosInstance.get(`${url}${qs ? `?${qs}` : ""}`).then((res) => res.data);
};

const DashBoardLayerOne = () => {
  const { selectedApp, appsReady } = useApp();
  const packageName = selectedApp?.packageName || undefined;
  const [dateFilter, setDateFilter] = useState(null); // 'today', 'yesterday', 'custom', 'dateRange', or null
  const [customDateRange, setCustomDateRange] = useState(null); // Number of days
  const [dateRange, setDateRange] = useState(null); // { startDate: Date, endDate: Date }

  const [topCountriesRange, setTopCountriesRange] = useState("all");
  const [topCountriesDays, setTopCountriesDays] = useState(30);

  const {
    data,
    error: topAnalyticsError,
    isLoading: topAnalyticsLoading,
  } = useSWR(
    // Wait for AppContext to resolve the selected app before firing. This
    // prevents a first call without `packageName` followed by a correct one.
    appsReady
      ? ["admin/topAnalytics", packageName, topCountriesRange, topCountriesDays]
      : null,
    ([url, pkg, range, days]) => topAnalyticsFetcher(url, pkg, range, days),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60 * 60 * 1000, // 1 hour
      shouldRetryOnError: false, // Don't retry on 404 errors
      onError: (error) => {
        if (error?.response?.status !== 404) {
          console.error("Top analytics error:", error);
        }
      },
    }
  );

  const topAnalyticsData = data?.data;

  // Don't show loading or error states - just render with empty data
  // This allows the page to load even if the endpoint doesn't exist

  return (
    <>
      {/* UnitCountOne with Integrated Date Filter */}
      <UnitCountOne 
        packageName={packageName}
        dateFilter={dateFilter}
        customDateRange={customDateRange}
        dateRange={dateRange}
        onDateFilterChange={setDateFilter}
        onCustomDateRangeChange={setCustomDateRange}
        onDateRangeChange={setDateRange}
      />
      
      {/* User Count Graph - Beautiful Analytics */}
      <div className="row mt-5 mb-4">
        <UserCountGraph packageName={packageName} />
      </div>

      {/* Activity Line Chart - App-wise, responsive */}
      <div className="row mt-4">
        <ActivityLineChartWidget packageName={packageName} />
      </div>

      <section className="row gy-4 mt-1">
        {/* LatestRegisteredOne */}
        <LatestRegisteredOne analyticsData={topAnalyticsData || {}} />

        {/* TopPerformerOne */}
        <TopPerformerOne users={topAnalyticsData?.topUsers || []} />

        {/* Top Countries User */}
        <TopCountries
          topCountries={topAnalyticsData?.topCountries || []}
          meta={topAnalyticsData?.topCountriesMeta}
          range={topCountriesRange}
          days={topCountriesDays}
          onRangeChange={setTopCountriesRange}
          onDaysChange={setTopCountriesDays}
          loading={topAnalyticsLoading}
        />
      </section>
    </>
  );
};

export default DashBoardLayerOne;
