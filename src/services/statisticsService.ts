import type {
  ContestStatistics,
  DashboardStatistics,
  DetailParticipantStatistics,
  RoomDetailStatistics,
  RoomManagementStatistics,
} from "../types";
import { httpGet } from "./apiClient";

export const fetchDashboardStatistics = () =>
  httpGet<DashboardStatistics>("/api/Statistics/dashboard");

export const fetchContestStatistics = () =>
  httpGet<ContestStatistics>("/api/Statistics/contest");

export const fetchRoomManagementStatistics = () =>
  httpGet<RoomManagementStatistics>("/api/Statistics/roomManagement");

export const fetchRoomDetailStatistics = (roomId: number) =>
  httpGet<RoomDetailStatistics>(`/api/Statistics/roomDetail/${roomId}`);

export const fetchParticipantDetailStatistics = (attemptId: number) =>
  httpGet<DetailParticipantStatistics>(
    `/api/Statistics/detailParticipant/${attemptId}`
  );

