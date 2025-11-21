import { httpGet, httpPost } from "./apiClient";
import type { Message, PaginatedResult } from "../types";

export type SendMessageRequest = {
  title: string;
  content: string;
  type: "info" | "warning" | "error";
  roomId?: number;
  attemptId?: number;
};

export const sendMessageToRoom = (roomId: number, request: SendMessageRequest) =>
  httpPost<{ message: string }>(`/api/Room/${roomId}/message`, request);

export const sendMessageToAttempt = (attemptId: number, request: SendMessageRequest) =>
  httpPost<{ message: string }>(`/api/Attempt/${attemptId}/message`, {
    message: request.content,
    severity: request.type,
  });

export const getMessages = (params?: {
  page?: number;
  pageSize?: number;
  roomId?: number;
  contestId?: number;
}) =>
  httpGet<PaginatedResult<Message>>("/api/Message", {
    params: {
      page: params?.page ?? 1,
      pageSize: params?.pageSize ?? 20,
      roomId: params?.roomId,
      contestId: params?.contestId,
    },
  });

