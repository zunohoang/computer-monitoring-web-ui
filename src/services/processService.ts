import type { PaginatedResult, Process } from "../types";
import { httpDelete, httpGet } from "./apiClient";

export type ProcessFilterParams = {
  page?: number;
  pageSize?: number;
  attemptId?: number;
  status?: string;
  name?: string;
  from?: string;
  to?: string;
};

export const searchProcesses = (params: ProcessFilterParams) =>
  httpGet<PaginatedResult<Process>>("/api/Process/filter", { params });

export const killProcessByName = (attemptId: number, name: string) =>
  httpDelete<{ message: string }>(
    `/api/Process/kill?attemptId=${attemptId}&name=${encodeURIComponent(name)}`
  );

export const killProcessByPid = (attemptId: number, pid: number) =>
  httpDelete<{ message: string }>(
    `/api/Process/kill-by-pid?attemptId=${attemptId}&pid=${pid}`
  );

