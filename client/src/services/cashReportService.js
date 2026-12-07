import axiosInstance from "../utils/axiosInstance";

const BASE_URL = "/api/cash-reports";

export const fetchHolidays = (year) => axiosInstance.get(`${BASE_URL}/holidays`, { params: { year } });

export const fetchCashReports = (companyId) => axiosInstance.get(BASE_URL, { params: { companyId } });

export const saveCashReport = (payload) => axiosInstance.post(BASE_URL, payload);

export const deleteCashReport = (id) => axiosInstance.delete(`${BASE_URL}/${id}`);
