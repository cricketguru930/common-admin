import React, { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchGenMediaData, fetchAllGenMediaData } from "@/services/genMediaApi";
import useGenMediaStore from "@/store/genMediaStore";
import { useApp } from "@/context/AppContext";

/**
 * React Query hook for fetching GenMedia data
 * Implements the two-call strategy:
 * 1. First call: limit=10 to get total count
 * 2. Second call: limit=totalCount to get all data
 * Filters by selected app's packageName
 */
export const useGenMediaData = () => {
  const { setAllData, setLoading, setError } = useGenMediaStore();
  const { selectedApp } = useApp();
  const packageName = selectedApp?.packageName || null;

  // First query: Fetch initial 10 records to get total count
  const initialQuery = useQuery({
    queryKey: ["genMedia", "initial", packageName],
    queryFn: () => fetchGenMediaData(1, 10, packageName),
    staleTime: Infinity, // Never refetch automatically
    gcTime: Infinity, // Keep in cache forever
    enabled: true,
  });

  // Get total count from initial query
  const totalCount =
    initialQuery.data?.data?.pagination?.total ||
    initialQuery.data?.data?.genMedia_data?.length ||
    0;

  // Second query: Fetch all data if we have total count and initial query succeeded
  const allDataQuery = useQuery({
    queryKey: ["genMedia", "all", totalCount, packageName],
    queryFn: () => fetchAllGenMediaData(totalCount, packageName),
    enabled:
      !!totalCount &&
      initialQuery.isSuccess &&
      !initialQuery.isLoading &&
      totalCount > 10, // Only fetch all if there's more than 10 records
    staleTime: Infinity,
    gcTime: Infinity,
  });

  // Update Zustand store when data is available
  useEffect(() => {
    if (allDataQuery.isSuccess && allDataQuery.data?.data?.genMedia_data) {
      setAllData(allDataQuery.data.data.genMedia_data);
      setLoading(false);
      setError(null);
    } else if (initialQuery.isSuccess && totalCount <= 10) {
      // If total count is <= 10, use initial data
      setAllData(initialQuery.data?.data?.genMedia_data || []);
      setLoading(false);
      setError(null);
    }
  }, [
    allDataQuery.isSuccess,
    allDataQuery.data,
    initialQuery.isSuccess,
    initialQuery.data,
    totalCount,
    setAllData,
    setLoading,
    setError,
  ]);

  // Update loading state
  useEffect(() => {
    setLoading(initialQuery.isLoading || allDataQuery.isLoading);
  }, [initialQuery.isLoading, allDataQuery.isLoading, setLoading]);

  // Update error state
  useEffect(() => {
    if (initialQuery.error) {
      setError(initialQuery.error);
    } else if (allDataQuery.error) {
      setError(allDataQuery.error);
    }
  }, [initialQuery.error, allDataQuery.error, setError]);

  return {
    isLoading: initialQuery.isLoading || allDataQuery.isLoading,
    error: initialQuery.error || allDataQuery.error,
    data: allDataQuery.data || initialQuery.data,
    totalCount,
    refetch: () => {
      initialQuery.refetch();
      if (totalCount > 10) {
        allDataQuery.refetch();
      }
    },
  };
};

