import type { Contest, ContestDetail, PaginatedResult } from "../types";
import { httpDelete, httpGet, httpPost, httpPut } from "./apiClient";

export type ContestPayload = {
  name: string;
  description?: string;
  startTime?: string;
  endTime?: string;
};

export const fetchContests = () => httpGet<Contest[]>("/api/Contest");

export type ContestFilterParams = {
  page?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
  from?: string;
  to?: string;
  sortBy?: string;
  sortDirection?: "asc" | "desc";
};

export const searchContests = (params: ContestFilterParams) =>
  httpGet<PaginatedResult<Contest>>("/api/Contest/filter", { params });

export const fetchContestDetail = (id: number) =>
  httpGet<ContestDetail>(`/api/Contest/${id}`);

export const createContest = (payload: ContestPayload) =>
  httpPost<Contest>("/api/Contest", payload);

export const updateContest = (id: number, payload: ContestPayload) =>
  httpPut<Contest>(`/api/Contest/${id}`, payload);

export const deleteContest = (id: number) =>
  httpDelete<{ message: string }>(`/api/Contest/${id}`);

export type ContestExportData = {
  contest: {
    id: number;
    name: string;
    description?: string;
    startTime?: string;
    endTime?: string;
  };
  summary: {
    totalStudents: number;
    totalRooms: number;
    totalAttempts: number;
    totalViolations: number;
    studentsWithViolations: number;
    statusBreakdown: Record<string, number>;
  };
  students: Array<{
    sbd: number;
    fullName: string;
    roomCode: string;
    location: string;
    ipAddress: string;
    status: string;
    startedAt: string;
    endedAt: string;
    violationCount: number;
    violations: Array<{
      severity: string;
      note: string;
      handled: string;
      createdAt: string;
    }>;
  }>;
  rooms: Array<{
    roomId: number;
    roomCode: string;
    capacity: number;
    currentStudents: number;
    students: Array<{
      sbd: number;
      fullName: string;
      location: string;
      ipAddress: string;
      status: string;
      startedAt: string;
      endedAt: string;
      violationCount: number;
    }>;
  }>;
};

export const exportContestData = (id: number) =>
  httpGet<ContestExportData>(`/api/Contest/${id}/export`);

