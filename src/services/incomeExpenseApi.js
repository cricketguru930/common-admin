import axiosInstance from "@/axiosInstance/axiosInstance";

/**
 * List income / expense entries (no pagination).
 * GET admin/income-expense
 * @param {object} params - { packageName?, type?, from?, to?, sortBy?, sortOrder? }
 * @returns {Promise<Array>}
 */
export const getIncomeExpenses = async (params = {}) => {
  try {
    const cleaned = {};
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") cleaned[k] = v;
    });
    const res = await axiosInstance.get("admin/income-expense", { params: cleaned });
    return res?.data?.data ?? [];
  } catch (error) {
    throw error;
  }
};

/**
 * Create an income / expense entry.
 * POST admin/income-expense/add
 * @param {object} payload - { packageName, type, title, amount, date, userName?, notes? }
 */
export const createIncomeExpense = async (payload) => {
  try {
    const res = await axiosInstance.post("admin/income-expense/add", payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Update an income / expense entry.
 * PUT admin/income-expense/update/{id}
 */
export const updateIncomeExpense = async (id, payload) => {
  try {
    const res = await axiosInstance.put(`admin/income-expense/update/${id}`, payload);
    return res?.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Soft-delete an income / expense entry.
 * DELETE admin/income-expense/delete/{id}
 */
export const deleteIncomeExpense = async (id) => {
  try {
    const res = await axiosInstance.delete(`admin/income-expense/delete/${id}`);
    return res?.data;
  } catch (error) {
    throw error;
  }
};
