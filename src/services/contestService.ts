import type { Contest, ContestDetail } from "../types";
import { httpDelete, httpGet, httpPost, httpPut } from "./apiClient";

export type ContestPayload = {
  name: string;
  description?: string;
  startTime?: string;
  endTime?: string;
};

export const fetchContests = () => httpGet<Contest[]>("/api/Contest");

export const fetchContestDetail = (id: number) =>
  httpGet<ContestDetail>(`/api/Contest/${id}`);

export const createContest = (payload: ContestPayload) =>
  httpPost<Contest>("/api/Contest", payload);

export const updateContest = (id: number, payload: ContestPayload) =>
  httpPut<Contest>(`/api/Contest/${id}`, payload);

export const deleteContest = (id: number) =>
  httpDelete<{ message: string }>(`/api/Contest/${id}`);

