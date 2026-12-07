import axiosInstance from "../utils/axiosInstance";

const BASE_URL = "/api/cash-presets";

export const fetchCashPresets = (companyId) =>
  axiosInstance.get(BASE_URL, { params: { companyId } });

export const createCashPreset = (payload) => axiosInstance.post(BASE_URL, payload);

export const updateCashPreset = (id, payload) => axiosInstance.put(`${BASE_URL}/${id}`, payload);

export const deleteCashPreset = (id) => axiosInstance.delete(`${BASE_URL}/${id}`);
