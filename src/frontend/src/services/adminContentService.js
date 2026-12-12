import { readApiResponse } from "./apiResponse.js";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

async function request(path, { method = "GET", body } = {}) {
  const token = window.localStorage.getItem("auth-token");
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const isFormData = body instanceof FormData;
  if (body && !isFormData) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/admin/content/${path}`, {
      method,
      headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new Error("Không thể kết nối máy chủ để tải dữ liệu quản trị.");
  }
  return readApiResponse(response);
}

const adminContentService = {
  getOverview: () => request("overview"),
  getReviews: () => request("reviews"),
  getCrafts: () => request("crafts"),
  createCraft: (data) => request("crafts", { method: "POST", body: data }),
  updateCraft: (id, data) => request(`crafts/${id}`, { method: "PUT", body: data }),
  deleteCraft: (id, confirm = false) => request(`crafts/${id}${confirm ? "?confirm=true" : ""}`, { method: "DELETE" }),
  getVillages: () => request("villages"),
  createVillage: (data) => request("villages", { method: "POST", body: data }),
  updateVillage: (id, data) => request(`villages/${id}`, { method: "PUT", body: data }),
  deleteVillage: (id, confirm = false) => request(`villages/${id}${confirm ? "?confirm=true" : ""}`, { method: "DELETE" }),
  getCraftRequests: () => request("craft-requests"),
  reviewCraftRequest: (id, data) => request(`craft-requests/${id}/review`, { method: "PATCH", body: data }),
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
  getMedia: () => request("media"),
  updateMediaVisibility: (id, visible) => request(`media/${id}/visibility`, {
    method: "PATCH",
    body: { visible },
  }),
  deleteMedia: (id) => request(`media/${id}`, { method: "DELETE" }),
};

export default adminContentService;
