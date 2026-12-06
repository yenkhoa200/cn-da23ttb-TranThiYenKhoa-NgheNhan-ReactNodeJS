import { readApiResponse } from "./apiResponse.js";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

async function request(path, { method = "GET", body } = {}) {
  const token = window.localStorage.getItem("auth-token");
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (body) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/admin/content/${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Không thể kết nối máy chủ để tải dữ liệu quản trị.");
  }
  return readApiResponse(response);
}

const adminContentService = {
  getCrafts: () => request("crafts"),
  updateCraftStatus: (id, status) => request(`crafts/${id}/status`, {
    method: "PATCH",
    body: { status },
  }),
  warnCraftArtisans: (id, reason) => request(`crafts/${id}/warning`, {
    method: "POST",
    body: { reason },
  }),
  getStories: () => request("stories"),
  updateStoryStatus: (id, status) => request(`stories/${id}/status`, {
    method: "PATCH",
    body: { status },
  }),
  warnStoryArtisan: (id, reason) => request(`stories/${id}/warning`, {
    method: "POST",
    body: { reason },
  }),
  getExperiences: () => request("experiences"),
  updateExperienceStatus: (id, status) => request(`experiences/${id}/status`, {
    method: "PATCH",
    body: { status },
  }),
  warnExperienceArtisan: (id, reason) => request(`experiences/${id}/warning`, {
    method: "POST",
    body: { reason },
  }),
};

export default adminContentService;
