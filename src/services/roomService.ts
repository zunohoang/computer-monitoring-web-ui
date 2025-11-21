import type { PaginatedResult, Room, RoomDetail } from "../types";
import { httpDelete, httpGet, httpPost, httpPut } from "./apiClient";

export type RoomPayload = {
  contestId: number;
  accessCode?: string;
  rgStartTime: string;
  rgEndTime: string;
  capacity?: number;
};

export const fetchRooms = () => httpGet<Room[]>("/api/Room");

export const fetchRoomsByContestId = (contestId: number) =>
  httpGet<Room[]>(`/api/Room/contest/${contestId}`);

export const fetchRoomDetail = (roomId: number) =>
  httpGet<RoomDetail>(`/api/Room/${roomId}`);

export type RoomFilterParams = {
  page?: number;
  pageSize?: number;
  contestId?: number;
  keyword?: string;
  accessCode?: string;
  status?: string;
  minCapacity?: number;
  maxCapacity?: number;
};

export const searchRooms = (params: RoomFilterParams) =>
  httpGet<PaginatedResult<Room>>("/api/Room/filter", { params });

export const createRoom = (payload: RoomPayload) =>
  httpPost<Room>(`/api/Room`, payload);

export const updateRoom = (roomId: number, payload: RoomPayload) =>
  httpPut<{ message: string; room: Room }, RoomPayload>(
    `/api/Room/${roomId}`,
    payload
  );

export const deleteRoom = (roomId: number) =>
  httpDelete<{ message: string }>(`/api/Room/${roomId}`);

export type RoomExportData = {
  room: {
    id: number;
    accessCode: string;
    capacity: number;
    contestName: string;
    rgStartTime: string;
    rgEndTime: string;
  };
  summary: {
    totalStudents: number;
    totalViolations: number;
    studentsWithViolations: number;
    statusBreakdown: Record<string, number>;
  };
  students: Array<{
    sbd: number;
    fullName: string;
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
};

export const exportRoomData = (roomId: number) =>
  httpGet<RoomExportData>(`/api/Room/${roomId}/export`);

