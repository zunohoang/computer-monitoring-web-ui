import type { ContestLabel } from "../types";
import { httpDelete, httpPost, httpPut } from "./apiClient";

export type ContestLabelPayload = {
  sbd: number;
  fullName: string;
  contestId: number;
  userId?: number;
};

export type ContestLabelBulkPayload = {
  sbd: number;
  fullName: string;
  userId?: number;
};

export const createContestLabel = (payload: ContestLabelPayload) =>
  httpPost<ContestLabel>("/api/ContestSbd", payload);

export const bulkImportContestLabels = (
  contestId: number,
  payload: ContestLabelBulkPayload[]
) =>
  httpPost<{ message: string }>(
    `/api/ContestSbd/bulk/${contestId}`,
    payload
  );

export const deleteContestLabel = (id: number) =>
  httpDelete<{ message: string }>(`/api/ContestSbd/${id}`);


export const updateContestLabel = (id: number, payload: ContestLabelPayload) =>
  httpPut<{ message: string }>(`/api/ContestSbd/${id}`, payload);
