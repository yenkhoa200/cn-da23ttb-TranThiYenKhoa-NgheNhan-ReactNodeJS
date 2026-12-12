import { readApiResponse } from "./apiResponse.js";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

async function request(path, { method = "GET", body } = {}) {
  const token = window.localStorage.getItem("auth-token");
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/admin/accounts${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Không thể kết nối máy chủ. Vui lòng kiểm tra backend đang chạy.");
  }
  return readApiResponse(response);
}

const adminAccountService = {
  getAll: () => request(""),
  updateStatus: (id, status) => request(`/${id}/status`, {
    method: "PUT",
    body: { status },
  }),
  deleteAccount: (id) => request(`/${id}`, {
    method: "DELETE",
  }),
};

export default adminAccountService;
