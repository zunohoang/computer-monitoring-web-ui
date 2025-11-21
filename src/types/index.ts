// Domain model types shared across the frontend.
export interface User {
  id: number;
  username?: string;
  email?: string;
  role?: "ADMIN" | "EXAMINER" | "PROCTOR";
  fullName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Contest {
  id: number;
  name: string;
  description?: string;
  startTime?: string;
  endTime?: string;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
}

export interface ContestDetail extends Contest {
  rooms: Room[];
  contestSbds: ContestLabel[];
  creator?: User;
}

export interface ContestStatistics {
  totalContests: number;
  onGoingContestsQty: number;
  upCommingContestsQty: number;
}

export interface Room {
  id: number;
  contestId: number;
  accessCode?: string;
  rgStartTime: string;
  rgEndTime: string;
  capacity?: number;
  contestName?: string;
}

export interface RoomDetail {
  id: number;
  contestId: number;
  accessCode?: string;
  rgStartTime: string;
  rgEndTime: string;
  capacity?: number;
  contest?: Contest;
  participants: AttemptParticipant[];
}

export interface Attempt {
  id: number;
  contestId: number;
  sbd: number;
  rsCt?: string;
  fullName?: string;
  ipAddress?: string;
  location?: string;
  roomId?: number;
  roomAccessCode?: string;
  status?: string;
  approvalStatus?: "pending" | "approved" | "rejected";
  startedAt?: string;
  endedAt?: string;
  violationCount?: number;
}

export interface AttemptParticipant {
  attemptId: number;
  sbd: number;
  fullName?: string;
  status?: string;
  ipAddress?: string;
  location?: string;
  startedAt?: string;
  endedAt?: string;
}

export interface Process {
  id: number;
  pid: number;
  name: string;
  parentId?: number;
  startTime?: string;
  endTime?: string;
  startedAt?: string;
  endedAt?: string;
  attemptId: number;
  status: string;
  studentCode?: number;
  studentName?: string;
  contestName?: string;
}

export interface Image {
  id: number;
  text: string;
  createdAt: string;
  meta: string;
  status: "active" | "deleted";
}

export interface AuditLog {
  id: number;
  type: string;
  attemptId?: number;
  processId?: number;
  imageId?: number;
  alertId?: number;
  createdAt: string;
  details: string;
  attempt?: AuditAttempt;
}

export interface Alert {
  id: number;
  code: "warning" | "critical";
  name: string;
  description: string;
  severity: "low" | "medium" | "high";
  updatedAt: string;
}

export interface Violation {
  id: number;
  severity?: "low" | "medium" | "high";
  text?: string;
  note?: string;
  handled: boolean;
  handledAt?: string;
  handledBy?: number;
  attemptId: number;
  sbd?: number;
  contestName?: string;
  alertId?: number;
  createdBy?: number;
  createdAt: string;
  updatedAt?: string;
  logStartTime?: string;
  logEndTime?: string;
}

export interface Message {
  id: number;
  type: "info" | "warning" | "error";
  content: string;
  createdAt: string;
  createdBy: number;
  roomId: number;
  attemptId: number;
  contextId: number;
  title: string;
  senderName?: string;
}

export interface ProcessBlacklist {
  id: number;
  contestId: number;
  contestName?: string;
  name: string;
  description?: string;
}

export interface ContestProcessBlacklist {
  id: number;
  processId: number;
  contestId: number;
}

export interface ContestLabel {
  id: number;
  sbd: number;
  fullName: string;
  contestId: number;
  userId: number;
}

export interface DashboardStatistics {
  onGoingContestsQty: number;
  openingRoomsQty: number;
  performingParticipantsQty: number;
  pendingParticipantsQty: number;
}

export interface DetailParticipantStatistics {
  screenshotsQty: number;
  runningProcessesQty: number;
  totalProcesses: number;
  violationQty: number;
}

export interface RoomDetailStatistics {
  rejectedQty: number;
  acceptedQty: number;
  joinedQty: number;
}

export interface RoomManagementStatistics {
  openingRoomsQty: number;
  attemptsQty: number;
  violationsQty: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary?: Record<string, unknown>;
}

export interface AuditAttempt {
  id: number;
  studentCode?: string;
  studentName?: string;
  fullName?: string;
  machineName?: string;
  roomId?: number;
  roomCode?: string;
  contestName?: string;
}

export interface AuditProcess {
  id: number;
  pid: number;
  name: string;
  parentId: number;
  startTime?: string;
  endTime?: string;
  status: string;
}

export interface AttemptAuditData {
  attempt?: AuditAttempt;
  processes?: AuditProcess[];
}

export interface ScreenshotInfo {
  id: number;
  attemptId: number;
  imageUrl: string;
  createdAt: string;
  fileSize?: string | null;
}

export interface AttemptScreenshots {
  attemptId: number;
  totalCount: number;
  screenshots: ScreenshotInfo[];
}
