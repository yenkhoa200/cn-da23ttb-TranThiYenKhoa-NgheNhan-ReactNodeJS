import { readApiResponse } from "./apiResponse.js";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

async function request(path, { method = "GET" } = {}) {
  const token = window.localStorage.getItem("auth-token");
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error("Không thể kết nối máy chủ để tải thông báo.");
  }
  return readApiResponse(response);
}

const notificationService = {
  getAdminNotifications: () => request("/admin/notifications"),
  markAllAdminRead: () => request("/admin/notifications/read-all", { method: "PATCH" }),
  markAdminRead: (id) => request(`/admin/notifications/${id}/read`, { method: "PATCH" }),
  getArtisanNotifications: () => request("/artisan/notifications"),
  markAllArtisanRead: () => request("/artisan/notifications/read-all", { method: "PATCH" }),
  markArtisanRead: (id) => request(`/artisan/notifications/${id}/read`, { method: "PATCH" }),
};

export default notificationService;
