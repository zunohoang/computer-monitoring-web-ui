import type { AuditLog, AttemptAuditData, PaginatedResult } from "../types";
import { httpGet } from "./apiClient";

export type AuditLogFilter = {
  type?: string;
  attemptId?: number;
  alertId?: number;
  fromDate?: string;
  toDate?: string;
  page?: number;
  pageSize?: number;
};

export const fetchAuditLogs = (filter: AuditLogFilter) =>
  httpGet<PaginatedResult<AuditLog>>("/api/AuditLog", {
    params: {
      ...filter,
    },
  });

export const fetchAttemptAuditData = (attemptId: number) =>
  httpGet<AttemptAuditData>(`/api/AuditLog/attempt/${attemptId}`);

