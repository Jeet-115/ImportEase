import axiosInstance from "../utils/axiosInstance";

const BASE_URL = "/api/cash-heads";

export const fetchCashHeads = (companyId) => {
  const url = companyId ? `${BASE_URL}?companyId=${companyId}` : BASE_URL;
  return axiosInstance.get(url);
};

export const fetchCashHeadById = (id) =>
  axiosInstance.get(`${BASE_URL}/${id}`);

export const createCashHead = (payload) =>
  axiosInstance.post(BASE_URL, payload);

export const updateCashHead = (id, payload) =>
  axiosInstance.put(`${BASE_URL}/${id}`, payload);

export const deleteCashHead = (id) =>
  axiosInstance.delete(`${BASE_URL}/${id}`);

export const uploadCashHeads = (companyId, file) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("companyId", companyId);
  return axiosInstance.post(`${BASE_URL}/upload`, formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
};

export const downloadCashHeadsSample = async (format = "xlsx") => {
  const ext = format === "csv" ? "csv" : "xlsx";
  const response = await axiosInstance.get(`${BASE_URL}/sample.${ext}`, {
    responseType: "blob",
  });

  const blob = new Blob([response.data], {
    type:
      ext === "csv"
        ? "text/csv;charset=utf-8"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `cash-heads-sample.${ext}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
