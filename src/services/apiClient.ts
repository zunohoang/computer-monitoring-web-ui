import axios, { type AxiosRequestConfig } from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") ??
  "http://localhost:5000";

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const onUnauthorized = (handler: (() => void) | null) => {
  unauthorizedHandler = handler;
};

export const getHubUrl = () => `${API_BASE_URL}/hubs/monitor`;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = authToken;
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      unauthorizedHandler?.();
    }
    const message =
      error.response?.data?.message ||
      error.message ||
      "Đã xảy ra lỗi không xác định";
    return Promise.reject(new Error(message));
  }
);

export async function httpGet<T>(
  url: string,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await apiClient.get<T>(url, config);
  return response.data;
}

export async function httpPost<T, B = unknown>(url: string, body?: B) {
  const response = await apiClient.post<T>(url, body);
  return response.data;
}

export async function httpPut<T, B = unknown>(url: string, body?: B) {
  const response = await apiClient.put<T>(url, body);
  return response.data;
}

export async function httpDelete<T>(url: string) {
  const response = await apiClient.delete<T>(url);
  return response.data;
}

