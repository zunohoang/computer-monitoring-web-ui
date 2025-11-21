import type { Attempt, PaginatedResult } from "../types";
import { httpDelete, httpGet, httpPut } from "./apiClient";

export const fetchAttemptsByContest = (contestId: number) =>
  httpGet<Attempt[]>(`/api/Attempt/contest/${contestId}`);

export type AttemptFilterParams = {
  page?: number;
  pageSize?: number;
  contestId?: number | null;
  roomId?: number;
  status?: string;
  sbd?: number;
  keyword?: string;
};

export const searchAttempts = (params: AttemptFilterParams) =>
  httpGet<PaginatedResult<Attempt>>("/api/Attempt", {
    params: {
      ...params,
      contestId: params.contestId ?? undefined,
    },
  });

export const fetchAttemptsByRoom = (roomId: number) =>
  httpGet<Attempt[]>(`/api/Attempt/room/${roomId}`);

export const fetchAttemptById = (id: number) =>
  httpGet<Attempt>(`/api/Attempt/${id}`);

export const updateAttemptStatus = (id: number, status: string) =>
  httpPut<{ message: string; attempt: Attempt }>(`/api/Attempt/${id}/status`, {
    status,
  });

export const deleteAttempt = (id: number) =>
  httpDelete<{ message: string }>(`/api/Attempt/${id}`);

