import axios from "axios";

const API_BASE_URL = "https://faceswapapi.uniqcrafts.com";

/**
 * Fetch faceSwap data with pagination
 * @param {number} page - Page number
 * @param {number} limit - Number of items per page
 * @returns {Promise} API response
 */
export const fetchFaceSwapData = async (page = 1, limit = 10) => {
  try {
    const response = await axios.get(
      `${API_BASE_URL}/user/faceSwap/getAllmax?page=${page}&limit=${limit}`
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching faceSwap data:", error);
    throw error;
  }
};

/**
 * Fetch all faceSwap data (used after initial fetch to get total count)
 * @param {number} totalCount - Total number of records to fetch
 * @returns {Promise} API response with all data
 */
export const fetchAllFaceSwapData = async (totalCount) => {
  try {
    const response = await axios.get(
      `${API_BASE_URL}/user/faceSwap/getAllmax?page=1&limit=${totalCount}`
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching all faceSwap data:", error);
    throw error;
  }
};

