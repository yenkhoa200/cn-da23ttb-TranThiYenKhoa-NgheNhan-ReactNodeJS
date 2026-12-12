import { readApiResponse } from "./apiResponse.js";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

const touristProfileService = {
  async uploadAvatar(file) {
    const body = new FormData();
    body.append("file", file);

    const token = window.localStorage.getItem("auth-token");
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/tourist/profile/avatar`, {
        method: "PUT",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body,
      });
    } catch {
      throw new Error("Không thể kết nối máy chủ. Vui lòng kiểm tra backend đang chạy.");
    }

    return readApiResponse(response);
  },
};

export default touristProfileService;
