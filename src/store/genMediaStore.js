import { create } from "zustand";

/**
 * Zustand store for caching GenMedia data
 * Stores the full dataset in memory for fast filtering/sorting/searching
 */
const useGenMediaStore = create((set, get) => ({
  // Raw data from API
  allData: [],
  
  // Loading state
  isLoading: false,
  
  // Error state
  error: null,
  
  // Set all data
  setAllData: (data) => {
    set({ allData: data, error: null });
  },
  
  // Set loading state
  setLoading: (loading) => {
    set({ isLoading: loading });
  },
  
  // Set error state
  setError: (error) => {
    set({ error, isLoading: false });
  },
  
  // Clear all data
  clearData: () => {
    set({ allData: [], error: null, isLoading: false });
  },
  
  // Get unique userImages count
  getUniqueUserImagesCount: () => {
    const { allData } = get();
    const uniqueUserImages = new Set(
      allData.map((item) => item.userImage)
    );
    return uniqueUserImages.size;
  },
  
  // Remove item by ID (for delete functionality)
  removeItem: (itemId) => {
    set((state) => ({
      allData: state.allData.filter((item) => item._id !== itemId),
    }));
  },
}));

export default useGenMediaStore;

