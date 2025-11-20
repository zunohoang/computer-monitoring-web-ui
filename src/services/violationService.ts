import type { Violation } from "../types";
import { httpGet, httpPut } from "./apiClient";

export const fetchViolations = () => httpGet<Violation[]>("/api/Violation");

export const fetchViolationsByAttempt = (attemptId: number) =>
  httpGet<Violation[]>(`/api/Violation/attempt/${attemptId}`);

export const updateViolation = (
  id: number,
  payload: Partial<Pick<Violation, "severity" | "note" | "handled">>
) => httpPut(`/api/Violation/${id}`, payload);

