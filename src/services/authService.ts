import type { User } from "../types";
import { httpGet, httpPost } from "./apiClient";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  user?: User;
  token?: string;
}

export const login = (payload: LoginPayload) =>
  httpPost<AuthResponse>("/api/Auth/login", payload);

export const fetchUserProfile = (userId: number) =>
  httpGet<User>(`/api/Profile/${userId}`);

