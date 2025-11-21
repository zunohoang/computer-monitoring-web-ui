import type { ProcessBlacklist } from "../types";
import { httpDelete, httpGet, httpPost, httpPut } from "./apiClient";

export type ProcessBlacklistItemRequest = {
  name: string;
  description?: string;
};

export const getBlacklistByContest = (contestId: number) =>
  httpGet<ProcessBlacklist[]>(`/api/ProcessBlacklist/contest/${contestId}`);

export const addProcessToBlacklist = (
  contestId: number,
  request: ProcessBlacklistItemRequest
) =>
  httpPost<ProcessBlacklist>(
    `/api/ProcessBlacklist/contest/${contestId}/process`,
    request
  );

export const updateProcessInBlacklist = (
  contestId: number,
  processId: number,
  request: ProcessBlacklistItemRequest
) =>
  httpPut<ProcessBlacklist>(
    `/api/ProcessBlacklist/contest/${contestId}/process/${processId}`,
    request
  );

export const deleteProcessFromBlacklist = (
  contestId: number,
  processId: number
) =>
  httpDelete<{ message: string }>(
    `/api/ProcessBlacklist/contest/${contestId}/process/${processId}`
  );

export const initializeBlacklistForContest = (contestId: number) =>
  httpPost<{ message: string }>(
    `/api/ProcessBlacklist/contest/${contestId}/initialize`
  );

