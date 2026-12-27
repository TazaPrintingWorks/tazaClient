import axios from "axios";
import { getAccessToken } from "../utils/localStorage/getAccessToken";
import { getRefreshToken } from "../utils/localStorage/getRefreshToken";
import { updateTokens } from "../utils/localStorage/updateToken";

// I use the local Vite /api proxy in development and the public Node API in production.
const configuredBase = String(import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
export const API_BASE_URL = configuredBase
  ? `${configuredBase}/api/v1/`
  : "/api/v1/";

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

let isRefreshing = false;
let failedQueue = [];

/**
 * Process queued requests after refresh completes
 */
const processQueue = (error, token = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else {
      promise.resolve(token);
    }
  });

  failedQueue = [];
};

/**
 * Request Interceptor
 */
axiosInstance.interceptors.request.use(
  (config) => {
    const accessToken = getAccessToken();

    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    try {
      const staffView = sessionStorage.getItem("taza_staff_dashboard_view");
      if (staffView && !config.headers["X-Staff-Dashboard-View"]) {
        config.headers["X-Staff-Dashboard-View"] = staffView;
      }
    } catch {
      // Ignore storage access errors.
    }

    return config;
  },
  (error) => Promise.reject(error),
);

/**
 * Response Interceptor
 */
axiosInstance.interceptors.response.use(
  (response) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ita:network-status", { detail: { online: true } }));
    }
    return response;
  },

  async (error) => {
    const originalRequest = error.config;

    if (error?.code === "ERR_CANCELED" || error?.name === "CanceledError") {
      return Promise.reject(error);
    }

    if (!error.response) {
      const offline = typeof navigator !== "undefined" && navigator.onLine === false;
      error.userMessage = offline
        ? "You are offline (internet disconnected). Check your connection and try again."
        : error?.code === "ECONNABORTED"
          ? "Request timed out while contacting the server. Please retry."
          : "Unable to reach the server. Check your network connection or try again.";
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("ita:network-status", {
            detail: { online: !offline, reachable: false, message: error.userMessage },
          }),
        );
      }
      return Promise.reject(error);
    }

    /**
     * Ignore refresh endpoint itself
     */
    if (originalRequest?.url?.includes("/auth/refresh")) {
      return Promise.reject(error);
    }

    /**
     * Handle expired access token
     */
    if (error.response?.status === 401 && !originalRequest._retry) {
      // Team Note: A failed login must show the real authentication error.
      // Never turn a login 401 into "Refresh token not found".
      const publicAuthPaths = [
        "/auth/login",
        "/auth/register",
        "/auth/forgot-password",
        "/auth/verify-otp",
        "/auth/reset-password",
      ];
      const requestUrl = String(originalRequest?.url || "");
      if (
        !getAccessToken() ||
        publicAuthPaths.some((path) => requestUrl.includes(path))
      ) {
        return Promise.reject(error);
      }

      /**
       * If another refresh request is already running,
       * wait for it to finish.
       */
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve,
            reject,
          });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;

            return axiosInstance(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = getRefreshToken();

        if (!refreshToken) {
          throw new Error("Refresh token not found");
        }

        const refreshResponse = await axios.post(
          `${API_BASE_URL}auth/refresh`,
          {
            refresh_token: refreshToken,
          },
        );

        const { access_token } = refreshResponse.data;

        updateTokens({
          access_token,
        });

        processQueue(null, access_token);

        originalRequest.headers.Authorization = `Bearer ${access_token}`;

        return axiosInstance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);

        localStorage.removeItem("user_details");

        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default axiosInstance;
