import type { PaginatedResult, Violation } from "../types";
import { httpGet, httpPost, httpPut } from "./apiClient";

export const fetchViolations = () => httpGet<Violation[]>("/api/Violation");

export type ViolationFilterParams = {
  page?: number;
  pageSize?: number;
  contestId?: number;
  attemptId?: number;
  sbd?: number;
  contestName?: string;
  severity?: string;
  handled?: boolean;
  keyword?: string;
  from?: string;
  to?: string;
};

export const searchViolations = (params: ViolationFilterParams) =>
  httpGet<PaginatedResult<Violation>>("/api/Violation/filter", { params });

export const fetchViolationsByAttempt = (attemptId: number) =>
  httpGet<Violation[]>(`/api/Violation/attempt/${attemptId}`);

export const updateViolation = (
  id: number,
  payload: Partial<Pick<Violation, "severity" | "note" | "handled">>
) => httpPut(`/api/Violation/${id}`, payload);

export const createViolation = (payload: {
  attemptId: number;
  severity: "low" | "medium" | "high";
  note: string;
}) => httpPost<Violation>("/api/Violation", payload);

