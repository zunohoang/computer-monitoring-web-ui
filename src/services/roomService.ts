import type { Room, RoomDetail } from "../types";
import { httpGet, httpPost } from "./apiClient";

export type RoomPayload = {
  contestId: number;
  accessCode: string;
  rgStartTime: string;
  rgEndTime: string;
  capacity?: number;
};

export const fetchRooms = () => httpGet<Room[]>("/api/Room");

export const fetchRoomsByContestId = (contestId: number) =>
  httpGet<Room[]>(`/api/Room/contest/${contestId}`);

export const fetchRoomDetail = (roomId: number) =>
  httpGet<RoomDetail>(`/api/Room/${roomId}`);

export const createRoom = (payload: RoomPayload) =>
  httpPost<Room>(`/api/Room`, payload);

