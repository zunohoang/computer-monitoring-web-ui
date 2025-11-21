import { generateContent } from "./geminiService";
import * as contestService from "./contestService";
import * as roomService from "./roomService";
import * as violationService from "./violationService";
import * as statisticsService from "./statisticsService";
import * as attemptService from "./attemptService";
import * as auditLogService from "./auditLogService";
import * as contestSbdService from "./contestSbdService";

export interface IntentAnalysis {
  action: string | null;
  parameters: {
    contestId?: number | null;
    name?: string | null;
    description?: string | null;
    startTime?: string | null;
    endTime?: string | null;
    roomId?: number | null;
    accessCode?: string | null;
    capacity?: number | null;
    rgStartTime?: string | null;
    rgEndTime?: string | null;
    sbd?: number | null;
    fullName?: string | null;
    attemptId?: number | null;
    violationId?: number | null;
    analysisType?: string | null;
  };
}

export interface ThinkingStep {
  step: number;
  type: "thinking" | "api_call" | "reasoning" | "decision";
  content: string;
  apiEndpoint?: string;
  apiMethod?: string;
  apiParams?: any;
  apiResult?: any;
  timestamp: Date;
}

export interface AgentResponse {
  success: boolean;
  message: string;
  data?: any;
  thinkingSteps?: ThinkingStep[];
}

const INTENT_ANALYSIS_PROMPT = `
Bạn là một AI assistant phân tích câu lệnh quản lý hệ thống thi cử.
Nhiệm vụ: hiểu câu của người dùng và trả về JSON HỢP LỆ theo mẫu bên dưới.

QUY ĐỊNH:
- Chỉ trả về JSON (không được thêm text khác).
- Nếu không xác định được action → action = null.
- Format thời gian phải là yyyy-MM-dd HH:mm.
- Với các ID (contestId, roomId, attemptId, violationId) → phải là số nguyên.

DANH SÁCH ACTION:

QUẢN LÝ CUỘC THI (CONTESTS):
- create_contest: Tạo cuộc thi mới
- list_contests: Xem danh sách cuộc thi  
- delete_contest: Xóa cuộc thi (cần contestId)
- update_contest: Cập nhật cuộc thi (cần contestId)
- get_contest_detail: Xem chi tiết cuộc thi (cần contestId)

QUẢN LÝ PHÒNG THI (ROOMS):
- create_room: Tạo phòng thi mới (cần contestId, accessCode, capacity)
- list_rooms: Xem danh sách phòng thi
- list_rooms_by_contest: Xem phòng theo cuộc thi (cần contestId)
- delete_room: Xóa phòng thi (cần roomId)
- get_room_detail: Xem chi tiết phòng (cần roomId)

QUẢN LÝ VI PHẠM (VIOLATIONS):
- list_violations: Xem tất cả vi phạm
- list_violations_by_attempt: Xem vi phạm theo thí sinh (cần attemptId)
- get_violation_detail: Xem chi tiết vi phạm (cần violationId)

THỐNG KÊ (STATISTICS):
- stats_dashboard: Thống kê tổng quan hệ thống
- stats_contest: Thống kê cuộc thi tổng quát
- stats_contest_detail: Thống kê chi tiết cuộc thi (cần contestId)
- stats_room_detail: Thống kê chi tiết phòng (cần roomId)
- stats_participant: Thống kê thí sinh (cần attemptId)
- stats_room_management: Thống kê quản lý phòng

QUẢN LÝ THÍ SINH (PARTICIPANTS):
- add_participant: Thêm thí sinh vào cuộc thi (cần contestId, sbd, fullName)
- list_participants: Xem danh sách thí sinh trong cuộc thi (cần contestId)

QUẢN LÝ LẦN THI (ATTEMPTS):
- list_attempts: Xem danh sách lần thi
- list_attempts_by_contest: Xem lần thi theo cuộc thi (cần contestId)
- list_attempts_by_room: Xem lần thi theo phòng (cần roomId)
- get_attempt_detail: Xem chi tiết lần thi (cần attemptId)

AUDIT LOGS:
- list_audit_logs: Xem nhật ký hệ thống
- list_audit_logs_by_attempt: Xem nhật ký theo thí sinh (cần attemptId)

PHÂN TÍCH DỮ LIỆU (ANALYSIS):
- analyze_contests: Phân tích danh sách cuộc thi (cần analysisType: "find_shortest_name" | "find_longest_name" | "count" | "general")

JSON OUTPUT FORMAT:
{
  "action": "<action_name>" | null,
  "parameters": {
    "contestId": number | null,
    "name": string | null,
    "description": string | null,
    "startTime": "yyyy-MM-dd HH:mm" | null,
    "endTime": "yyyy-MM-dd HH:mm" | null,
    "roomId": number | null,
    "accessCode": string | null,
    "capacity": number | null,
    "rgStartTime": "yyyy-MM-dd HH:mm" | null,
    "rgEndTime": "yyyy-MM-dd HH:mm" | null,
    "sbd": number | null,
    "fullName": string | null,
    "attemptId": number | null,
    "violationId": number | null,
    "analysisType": string | null
  }
}

VÍ DỤ NHẬN DẠNG:
- "Tạo cuộc thi Kiểm tra giữa kỳ" → create_contest
- "Xem danh sách cuộc thi" → list_contests
- "Xóa cuộc thi số 5" → delete_contest (contestId: 5)
- "Tạo phòng A101 cho cuộc thi 3" → create_room (contestId: 3, accessCode: "A101")
- "Xem thống kê tổng quan" → stats_dashboard
- "Thống kê cuộc thi số 2" → stats_contest_detail (contestId: 2)
- "Xem vi phạm của thí sinh 123" → list_violations_by_attempt (attemptId: 123)
- "Thêm thí sinh Nguyễn Văn A, SBD 1001 vào cuộc thi 5" → add_participant
- "Lấy danh sách cuộc thi rồi tìm cuộc thi tên ngắn nhất" → analyze_contests (analysisType: "find_shortest_name")
- "Tìm cuộc thi có tên dài nhất" → analyze_contests (analysisType: "find_longest_name")
- "Phân tích danh sách cuộc thi" → analyze_contests (analysisType: "general")

Các action phân tích (analyze_*):
- analyze_contests: Phân tích danh sách cuộc thi với các loại:
  + "find_shortest_name": Tìm cuộc thi có tên ngắn nhất
  + "find_longest_name": Tìm cuộc thi có tên dài nhất
  + "count": Đếm số lượng cuộc thi
  + "general": Phân tích tổng quan

Câu lệnh người dùng: "{userInput}"

CHỈ TRẢ VỀ JSON, KHÔNG ĐƯỢC THÊM GIẢI THÍCH.
`;

export async function processCommand(userInput: string): Promise<AgentResponse> {
  const thinkingSteps: ThinkingStep[] = [];
  let stepCounter = 1;

  try {
    // Bước 1: Suy nghĩ về yêu cầu của user
    thinkingSteps.push({
      step: stepCounter++,
      type: "thinking",
      content: `Phân tích yêu cầu: "${userInput}"`,
      timestamp: new Date(),
    });

    // Phân tích ý định của user bằng Gemini
    thinkingSteps.push({
      step: stepCounter++,
      type: "api_call",
      content: "Gọi Gemini API để phân tích ý định người dùng",
      apiEndpoint: "gemini/generateContent",
      apiMethod: "POST",
      timestamp: new Date(),
    });

    const intent = await analyzeIntent(userInput);

    thinkingSteps.push({
      step: stepCounter++,
      type: "reasoning",
      content: `Đã xác định action: ${intent.action || "null"}, parameters: ${JSON.stringify(intent.parameters)}`,
      timestamp: new Date(),
    });

    if (!intent.action) {
      thinkingSteps.push({
        step: stepCounter++,
        type: "decision",
        content: "Không thể xác định được action, trả về thông báo lỗi",
        timestamp: new Date(),
      });

      return {
        success: false,
        message: "❓ Tôi không hiểu lệnh này. Vui lòng thử lại hoặc hỏi 'Bạn có thể làm gì?' để xem danh sách chức năng.",
        thinkingSteps,
      };
    }

    // Bước 2: Thực thi hành động
    thinkingSteps.push({
      step: stepCounter++,
      type: "thinking",
      content: `Bắt đầu thực thi action: ${intent.action}`,
      timestamp: new Date(),
    });

    const result = await executeAction(intent, thinkingSteps, stepCounter);

    // Thêm thinking steps từ executeAction vào result
    if (result.thinkingSteps) {
      thinkingSteps.push(...result.thinkingSteps);
    }

    return {
      ...result,
      thinkingSteps,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Đã xảy ra lỗi không xác định";
    
    thinkingSteps.push({
      step: stepCounter++,
      type: "decision",
      content: `Lỗi xảy ra: ${errorMessage}`,
      timestamp: new Date(),
    });

    return {
      success: false,
      message: `❌ Đã xảy ra lỗi: ${errorMessage}`,
      thinkingSteps,
    };
  }
}

async function analyzeIntent(userInput: string): Promise<IntentAnalysis> {
  const prompt = INTENT_ANALYSIS_PROMPT.replace("{userInput}", userInput);
  
  try {
    const response = await generateContent(prompt);
    
    // Loại bỏ markdown code blocks nếu có
    let jsonText = response.replace(/```json/g, "").replace(/```/g, "").trim();
    
    // Parse JSON
    const intent = JSON.parse(jsonText) as IntentAnalysis;
    
    return intent;
  } catch (error) {
    console.error("Error analyzing intent:", error);
    return {
      action: null,
      parameters: {},
    };
  }
}

// Helper function để wrap response với thinkingSteps
function wrapResponse(response: Omit<AgentResponse, "thinkingSteps">, thinkingSteps: ThinkingStep[]): AgentResponse {
  return {
    ...response,
    thinkingSteps: thinkingSteps.length > 0 ? thinkingSteps : undefined,
  };
}

async function executeAction(
  intent: IntentAnalysis,
  thinkingSteps: ThinkingStep[],
  stepCounter: number
): Promise<AgentResponse> {
  if (!intent.action) {
    return {
      success: false,
      message: "❓ Tôi không hiểu lệnh này. Vui lòng thử lại hoặc hỏi 'Bạn có thể làm gì?' để xem danh sách chức năng.",
      thinkingSteps: [],
    };
  }

  const action = intent.action.toLowerCase();
  const params = intent.parameters || {};
  let currentStep = stepCounter;

  try {
    // Log action được chọn
    thinkingSteps.push({
      step: currentStep++,
      type: "decision",
      content: `Chọn action: ${action}`,
      timestamp: new Date(),
    });

    switch (action) {
      // CONTESTS
      case "create_contest":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: "Gọi API tạo cuộc thi",
          apiEndpoint: "/api/Contest",
          apiMethod: "POST",
          apiParams: params,
          timestamp: new Date(),
        });
        return await createContest(params, thinkingSteps, currentStep);
      case "list_contests":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: "Gọi API lấy danh sách cuộc thi",
          apiEndpoint: "/api/Contest",
          apiMethod: "GET",
          timestamp: new Date(),
        });
        return await listContests(thinkingSteps, currentStep);
      case "delete_contest":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: `Gọi API xóa cuộc thi ID ${params.contestId}`,
          apiEndpoint: `/api/Contest/${params.contestId}`,
          apiMethod: "DELETE",
          timestamp: new Date(),
        });
        return await deleteContest(params, thinkingSteps, currentStep);
      case "update_contest":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: `Gọi API cập nhật cuộc thi ID ${params.contestId}`,
          apiEndpoint: `/api/Contest/${params.contestId}`,
          apiMethod: "PUT",
          apiParams: params,
          timestamp: new Date(),
        });
        return await updateContest(params, thinkingSteps, currentStep);
      case "get_contest_detail":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: `Gọi API lấy chi tiết cuộc thi ID ${params.contestId}`,
          apiEndpoint: `/api/Contest/${params.contestId}`,
          apiMethod: "GET",
          timestamp: new Date(),
        });
        return await getContestDetail(params, thinkingSteps, currentStep);

      // ROOMS
      case "create_room":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: "Gọi API tạo phòng thi",
          apiEndpoint: "/api/Room",
          apiMethod: "POST",
          apiParams: params,
          timestamp: new Date(),
        });
        return await createRoom(params, thinkingSteps, currentStep);
      case "list_rooms":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: "Gọi API lấy danh sách phòng thi",
          apiEndpoint: "/api/Room",
          apiMethod: "GET",
          timestamp: new Date(),
        });
        return await listRooms();
      case "list_rooms_by_contest":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: `Gọi API lấy phòng thi theo cuộc thi ID ${params.contestId}`,
          apiEndpoint: `/api/Room/contest/${params.contestId}`,
          apiMethod: "GET",
          timestamp: new Date(),
        });
        return await listRoomsByContest(params, thinkingSteps, currentStep);
      case "delete_room":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: `Gọi API xóa phòng thi ID ${params.roomId}`,
          apiEndpoint: `/api/Room/${params.roomId}`,
          apiMethod: "DELETE",
          timestamp: new Date(),
        });
        return await deleteRoom(params, thinkingSteps, currentStep);
      case "get_room_detail":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: `Gọi API lấy chi tiết phòng thi ID ${params.roomId}`,
          apiEndpoint: `/api/Room/${params.roomId}`,
          apiMethod: "GET",
          timestamp: new Date(),
        });
        return await getRoomDetail(params, thinkingSteps, currentStep);

      // VIOLATIONS
      case "list_violations":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: "Gọi API lấy danh sách vi phạm",
          apiEndpoint: "/api/Violation",
          apiMethod: "GET",
          timestamp: new Date(),
        });
        return await listViolations(thinkingSteps, currentStep);
      case "list_violations_by_attempt":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: `Gọi API lấy vi phạm theo attempt ID ${params.attemptId}`,
          apiEndpoint: `/api/Violation/attempt/${params.attemptId}`,
          apiMethod: "GET",
          timestamp: new Date(),
        });
        return await listViolationsByAttempt(params, thinkingSteps, currentStep);
      case "get_violation_detail":
        return await getViolationDetail(params, thinkingSteps, currentStep);

      // STATISTICS
      case "stats_dashboard":
        return await getDashboardStats(thinkingSteps, currentStep);
      case "stats_contest":
        return await getContestStats(thinkingSteps, currentStep);
      case "stats_contest_detail":
        return await getContestDetailStats(params, thinkingSteps, currentStep);
      case "stats_room_detail":
        return await getRoomDetailStats(params, thinkingSteps, currentStep);
      case "stats_participant":
        return await getParticipantStats(params, thinkingSteps, currentStep);
      case "stats_room_management":
        return await getRoomManagementStats(thinkingSteps, currentStep);

      // PARTICIPANTS
      case "add_participant":
        return await addParticipant(params, thinkingSteps, currentStep);
      case "list_participants":
        return await listParticipants(params, thinkingSteps, currentStep);

      // ATTEMPTS
      case "list_attempts":
        return await listAttempts(thinkingSteps, currentStep);
      case "list_attempts_by_contest":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: `Gọi API lấy attempts theo cuộc thi ID ${params.contestId}`,
          apiEndpoint: `/api/Attempt/contest/${params.contestId}`,
          apiMethod: "GET",
          timestamp: new Date(),
        });
        return await listAttemptsByContest(params, thinkingSteps, currentStep);
      case "list_attempts_by_room":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: `Gọi API lấy attempts theo phòng ID ${params.roomId}`,
          apiEndpoint: `/api/Attempt/room/${params.roomId}`,
          apiMethod: "GET",
          timestamp: new Date(),
        });
        return await listAttemptsByRoom(params, thinkingSteps, currentStep);
      case "get_attempt_detail":
        thinkingSteps.push({
          step: currentStep++,
          type: "api_call",
          content: `Gọi API lấy chi tiết attempt ID ${params.attemptId}`,
          apiEndpoint: `/api/Attempt/${params.attemptId}`,
          apiMethod: "GET",
          timestamp: new Date(),
        });
        return await getAttemptDetail(params, thinkingSteps, currentStep);

      // AUDIT LOGS
      case "list_audit_logs":
        return await listAuditLogs(thinkingSteps, currentStep);
      case "list_audit_logs_by_attempt":
        return await listAuditLogsByAttempt(params, thinkingSteps, currentStep);

      // ANALYSIS ACTIONS
      case "analyze_contests":
        thinkingSteps.push({
          step: currentStep++,
          type: "thinking",
          content: `Bắt đầu phân tích danh sách cuộc thi với loại: ${params.analysisType || "general"}`,
          timestamp: new Date(),
        });
        return await analyzeContests(params, thinkingSteps, currentStep);

      default:
        thinkingSteps.push({
          step: currentStep++,
          type: "decision",
          content: `Không tìm thấy action "${action}"`,
          timestamp: new Date(),
        });
        return {
          success: false,
          message: `❓ Tôi không hiểu lệnh "${action}". Vui lòng thử lại.`,
          thinkingSteps,
        };
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Đã xảy ra lỗi";
    thinkingSteps.push({
      step: currentStep++,
      type: "decision",
      content: `Lỗi: ${errorMessage}`,
      timestamp: new Date(),
    });
    return {
      success: false,
      message: `❌ Lỗi: ${errorMessage}`,
      thinkingSteps,
    };
  }
}

// ========== CONTEST METHODS ==========

async function createContest(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  let currentStep = stepCounter || 1;
  const steps = thinkingSteps || [];

  steps.push({
    step: currentStep++,
    type: "thinking",
    content: `Đang tạo cuộc thi với tên: ${params.name}`,
    timestamp: new Date(),
  });
  if (!params.name) {
    return { success: false, message: "❌ Tên cuộc thi không được để trống" };
  }

  const startTime = params.startTime 
    ? new Date(params.startTime).toISOString()
    : new Date().toISOString();
  const endTime = params.endTime 
    ? new Date(params.endTime).toISOString()
    : new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

  const contest = await contestService.createContest({
    name: params.name,
    description: params.description || undefined,
    startTime,
    endTime,
  });

  return {
    success: true,
    message: `✅ Đã tạo cuộc thi '${params.name}' thành công!\n📅 Thời gian: ${new Date(startTime).toLocaleString("vi-VN")} - ${new Date(endTime).toLocaleString("vi-VN")}\n🆔 ID: ${contest.id}`,
    data: contest,
  };
}

async function listContests(
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  let currentStep = stepCounter || 1;
  const steps = thinkingSteps || [];

  try {
    const contests = await contestService.fetchContests();
    
    if (steps.length > 0) {
      const lastStep = steps[steps.length - 1];
      if (lastStep.type === "api_call") {
        lastStep.apiResult = { count: contests?.length || 0, success: true };
      }
    }

    steps.push({
      step: currentStep++,
      type: "reasoning",
      content: `Đã nhận được ${contests?.length || 0} cuộc thi từ API`,
      timestamp: new Date(),
    });
    
    if (!contests || contests.length === 0) {
      steps.push({
        step: currentStep++,
        type: "decision",
        content: "Không có cuộc thi nào, trả về thông báo trống",
        timestamp: new Date(),
      });
      return { success: true, message: "📋 Chưa có cuộc thi nào.", thinkingSteps: steps };
    }

    steps.push({
      step: currentStep++,
      type: "thinking",
      content: `Đang format danh sách ${contests.length} cuộc thi để hiển thị`,
      timestamp: new Date(),
    });

    let message = `📋 Danh sách cuộc thi (Tổng: ${contests.length}):\n\n`;
    contests.forEach((contest) => {
      message += `🏆 ${contest.name} (ID: ${contest.id})\n`;
      if (contest.startTime) {
        message += `   ⏰ ${new Date(contest.startTime).toLocaleString("vi-VN")} - ${contest.endTime ? new Date(contest.endTime).toLocaleString("vi-VN") : "N/A"}\n`;
      }
      message += `\n`;
    });

    return { success: true, message, data: contests, thinkingSteps: steps };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    steps.push({
      step: currentStep++,
      type: "decision",
      content: `Lỗi khi lấy danh sách cuộc thi: ${errorMsg}`,
      timestamp: new Date(),
    });
    throw error;
  }
}

async function deleteContest(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.contestId) {
    steps.push({
      step: currentStep++,
      type: "decision",
      content: "Thiếu contestId, trả về lỗi",
      timestamp: new Date(),
    });
    return { success: false, message: "❌ Vui lòng cung cấp ID cuộc thi cần xóa", thinkingSteps: steps };
  }

  try {
    await contestService.deleteContest(params.contestId);
    steps.push({
      step: currentStep++,
      type: "reasoning",
      content: `Đã xóa thành công cuộc thi ID ${params.contestId}`,
      timestamp: new Date(),
    });
    return {
      success: true,
      message: `✅ Đã xóa cuộc thi ID ${params.contestId} thành công!`,
      thinkingSteps: steps,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    steps.push({
      step: currentStep++,
      type: "decision",
      content: `Lỗi khi xóa: ${errorMsg}`,
      timestamp: new Date(),
    });
    throw error;
  }
}

async function updateContest(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.contestId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID cuộc thi cần cập nhật" };
  }

  const existing = await contestService.fetchContestDetail(params.contestId);
  if (!existing) {
    return { success: false, message: `❌ Không tìm thấy cuộc thi ID ${params.contestId}` };
  }

  const contest = await contestService.updateContest(params.contestId, {
    name: params.name || existing.name,
    description: params.description || existing.description || undefined,
    startTime: params.startTime ? new Date(params.startTime).toISOString() : existing.startTime,
    endTime: params.endTime ? new Date(params.endTime).toISOString() : existing.endTime,
  });

  return {
    success: true,
    message: `✅ Đã cập nhật cuộc thi '${contest.name}' (ID: ${params.contestId})`,
    data: contest,
  };
}

async function getContestDetail(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.contestId) {
    steps.push({
      step: currentStep++,
      type: "decision",
      content: "Thiếu contestId, trả về lỗi",
      timestamp: new Date(),
    });
    return { success: false, message: "❌ Vui lòng cung cấp ID cuộc thi", thinkingSteps: steps };
  }

  try {
    const contest = await contestService.fetchContestDetail(params.contestId);
    
    if (steps.length > 0) {
      const lastStep = steps[steps.length - 1];
      if (lastStep.type === "api_call") {
        lastStep.apiResult = { success: !!contest, hasRooms: (contest?.rooms?.length || 0) > 0 };
      }
    }

    if (!contest) {
      steps.push({
        step: currentStep++,
        type: "decision",
        content: `Không tìm thấy cuộc thi ID ${params.contestId}`,
        timestamp: new Date(),
      });
      return { success: false, message: `❌ Không tìm thấy cuộc thi ID ${params.contestId}`, thinkingSteps: steps };
    }

    steps.push({
      step: currentStep++,
      type: "reasoning",
      content: `Đã nhận được thông tin cuộc thi: ${contest.name}, có ${contest.rooms?.length || 0} phòng`,
      timestamp: new Date(),
    });

    steps.push({
      step: currentStep++,
      type: "thinking",
      content: "Đang format thông tin để hiển thị cho người dùng",
      timestamp: new Date(),
    });

    let message = `🏆 CHI TIẾT CUỘC THI: ${contest.name}\n`;
    message += `🆔 ID: ${contest.id}\n`;
    message += `📝 Mô tả: ${contest.description || "N/A"}\n`;
    if (contest.startTime) {
      message += `⏰ Thời gian: ${new Date(contest.startTime).toLocaleString("vi-VN")} - ${contest.endTime ? new Date(contest.endTime).toLocaleString("vi-VN") : "N/A"}\n`;
    }
    message += `🚪 Số phòng: ${contest.rooms?.length || 0}\n`;

    if (contest.rooms && contest.rooms.length > 0) {
      message += `\n📍 Danh sách phòng:\n`;
      contest.rooms.forEach((room) => {
        message += `   • ${room.accessCode} (Sức chứa: ${room.capacity})\n`;
      });
    }

    return { success: true, message, data: contest, thinkingSteps: steps };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    steps.push({
      step: currentStep++,
      type: "decision",
      content: `Lỗi khi lấy chi tiết: ${errorMsg}`,
      timestamp: new Date(),
    });
    throw error;
  }
}

// ========== ROOM METHODS ==========

async function createRoom(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.contestId || !params.accessCode) {
    return { success: false, message: "❌ Cần có contestId và accessCode để tạo phòng" };
  }

  const rgStartTime = params.rgStartTime 
    ? new Date(params.rgStartTime).toISOString()
    : new Date().toISOString();
  const rgEndTime = params.rgEndTime 
    ? new Date(params.rgEndTime).toISOString()
    : new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();

  const room = await roomService.createRoom({
    contestId: params.contestId,
    accessCode: params.accessCode,
    capacity: params.capacity || 30,
    rgStartTime,
    rgEndTime,
  });

  return {
    success: true,
    message: `✅ Đã tạo phòng '${params.accessCode}' cho cuộc thi ID ${params.contestId}!\n👥 Sức chứa: ${params.capacity || 30}\n⏰ Thời gian: ${new Date(rgStartTime).toLocaleString("vi-VN")} - ${new Date(rgEndTime).toLocaleString("vi-VN")}`,
    data: room,
  };
}

async function listRooms(): Promise<AgentResponse> {
  const rooms = await roomService.fetchRooms();
  
  if (!rooms || rooms.length === 0) {
    return { success: true, message: "📋 Chưa có phòng thi nào." };
  }

  let message = `🚪 Danh sách phòng thi (Tổng: ${rooms.length}):\n\n`;
  rooms.forEach((room) => {
    message += `🏫 ${room.accessCode} (ID: ${room.id})\n`;
    message += `   👥 Sức chứa: ${room.capacity}\n`;
    if (room.rgStartTime) {
      message += `   ⏰ ${new Date(room.rgStartTime).toLocaleString("vi-VN")} - ${room.rgEndTime ? new Date(room.rgEndTime).toLocaleString("vi-VN") : "N/A"}\n`;
    }
    message += `\n`;
  });

  return { success: true, message, data: rooms };
}

async function listRoomsByContest(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.contestId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID cuộc thi" };
  }

  const rooms = await roomService.fetchRoomsByContestId(params.contestId);
  
  if (!rooms || rooms.length === 0) {
    return { success: true, message: `📋 Cuộc thi ID ${params.contestId} chưa có phòng nào.` };
  }

  let message = `🚪 Phòng thi của cuộc thi ID ${params.contestId} (Tổng: ${rooms.length}):\n\n`;
  rooms.forEach((room) => {
    message += `🏫 ${room.accessCode} (ID: ${room.id})\n`;
    message += `   👥 Sức chứa: ${room.capacity}\n`;
    if (room.rgStartTime) {
      message += `   ⏰ ${new Date(room.rgStartTime).toLocaleString("vi-VN")} - ${room.rgEndTime ? new Date(room.rgEndTime).toLocaleString("vi-VN") : "N/A"}\n`;
    }
    message += `\n`;
  });

  return { success: true, message, data: rooms };
}

async function deleteRoom(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.roomId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID phòng cần xóa" };
  }

  await roomService.deleteRoom(params.roomId);
  return {
    success: true,
    message: `✅ Đã xóa phòng ID ${params.roomId} thành công!`,
  };
}

async function getRoomDetail(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.roomId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID phòng" };
  }

  const room = await roomService.fetchRoomDetail(params.roomId);
  if (!room) {
    return { success: false, message: `❌ Không tìm thấy phòng ID ${params.roomId}` };
  }

  let message = `🏫 CHI TIẾT PHÒNG: ${room.accessCode}\n`;
  message += `🆔 ID: ${room.id}\n`;
  message += `👥 Sức chứa: ${room.capacity}\n`;
  if (room.rgStartTime) {
    message += `⏰ Thời gian: ${new Date(room.rgStartTime).toLocaleString("vi-VN")} - ${room.rgEndTime ? new Date(room.rgEndTime).toLocaleString("vi-VN") : "N/A"}\n`;
  }
  if (room.contest) {
    message += `🏆 Cuộc thi: ${room.contest.name}\n`;
  }

  return { success: true, message, data: room };
}

// ========== VIOLATION METHODS ==========

async function listViolations(
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  const violations = await violationService.fetchViolations();
  
  if (!violations || violations.length === 0) {
    return { success: true, message: "📋 Chưa có vi phạm nào được ghi nhận." };
  }

  let message = `⚠️ Danh sách vi phạm (Tổng: ${violations.length}):\n\n`;
  violations.slice(0, 20).forEach((v) => {
    message += `🚨 Vi phạm ID: ${v.id}\n`;
    message += `   👤 Attempt: ${v.attemptId}\n`;
    message += `   ⚠️ Mức độ: ${v.severity || "N/A"}\n`;
    message += `   📝 Ghi chú: ${v.note || "N/A"}\n`;
    message += `   ⏰ ${new Date(v.createdAt).toLocaleString("vi-VN")}\n\n`;
  });

  if (violations.length > 20) {
    message += `... và ${violations.length - 20} vi phạm khác\n`;
  }

  return { success: true, message, data: violations };
}

async function listViolationsByAttempt(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.attemptId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID attempt" };
  }

  const violations = await violationService.fetchViolationsByAttempt(params.attemptId);
  
  if (!violations || violations.length === 0) {
    return { success: true, message: `✅ Attempt ${params.attemptId} chưa có vi phạm nào.` };
  }

  let message = `⚠️ Vi phạm của Attempt ${params.attemptId} (Tổng: ${violations.length}):\n\n`;
  violations.forEach((v) => {
    message += `🚨 Vi phạm ID: ${v.id}\n`;
    message += `   ⚠️ Mức độ: ${v.severity || "N/A"}\n`;
    message += `   📝 Ghi chú: ${v.note || "N/A"}\n`;
    message += `   ⏰ ${new Date(v.createdAt).toLocaleString("vi-VN")}\n\n`;
  });

  return { success: true, message, data: violations };
}

async function getViolationDetail(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  // Note: API might not have get by ID, using search instead
  const violations = await violationService.fetchViolations();
  const violation = violations.find((v) => v.id === params.violationId);
  
  if (!violation) {
    return { success: false, message: `❌ Không tìm thấy vi phạm ID ${params.violationId}` };
  }

  let message = `🚨 CHI TIẾT VI PHẠM ID: ${violation.id}\n`;
  message += `👤 Attempt ID: ${violation.attemptId}\n`;
  message += `⚠️ Mức độ: ${violation.severity || "N/A"}\n`;
  message += `📝 Ghi chú: ${violation.note || "N/A"}\n`;
  message += `✅ Đã xử lý: ${violation.handled ? "Có" : "Chưa"}\n`;
  message += `⏰ Tạo lúc: ${new Date(violation.createdAt).toLocaleString("vi-VN")}\n`;

  return { success: true, message, data: violation };
}

// ========== STATISTICS METHODS ==========

async function getDashboardStats(
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  const stats = await statisticsService.fetchDashboardStatistics();

  let message = `📊 THỐNG KÊ TỔNG QUAN HỆ THỐNG\n`;
  message += `━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  message += `🏆 Cuộc thi đang diễn ra: ${stats.onGoingContestsQty}\n`;
  message += `🚪 Phòng đang mở: ${stats.openingRoomsQty}\n`;
  message += `✅ Thí sinh đang thi: ${stats.performingParticipantsQty}\n`;
  message += `⏳ Thí sinh chờ duyệt: ${stats.pendingParticipantsQty}\n`;

  return { success: true, message, data: stats };
}

async function getContestStats(
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  const stats = await statisticsService.fetchContestStatistics();

  let message = `📊 THỐNG KÊ CUỘC THI\n`;
  message += `━━━━━━━━━━━━━━━━━━━━━━━\n`;
  message += `📝 Tổng số cuộc thi: ${stats.totalContests}\n`;
  message += `🏃 Đang diễn ra: ${stats.onGoingContestsQty}\n`;
  message += `📅 Sắp diễn ra: ${stats.upCommingContestsQty}\n`;

  return { success: true, message, data: stats };
}

async function getContestDetailStats(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.contestId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID cuộc thi" };
  }

  // Note: API might need to be checked for this endpoint
  const contest = await contestService.fetchContestDetail(params.contestId);
  if (!contest) {
    return { success: false, message: `❌ Không tìm thấy cuộc thi ID ${params.contestId}` };
  }

  let message = `📊 THỐNG KÊ CUỘC THI ID ${params.contestId}\n`;
  message += `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  message += `🚪 Tổng số phòng: ${contest.rooms?.length || 0}\n`;
  // Add more stats if available

  return { success: true, message, data: contest };
}

async function getRoomDetailStats(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.roomId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID phòng" };
  }

  const stats = await statisticsService.fetchRoomDetailStatistics(params.roomId);

  let message = `📊 THỐNG KÊ PHÒNG ID ${params.roomId}\n`;
  message += `━━━━━━━━━━━━━━━━━━━━━━━\n`;
  message += `✅ Đã chấp nhận: ${stats.acceptedQty}\n`;
  message += `❌ Bị từ chối: ${stats.rejectedQty}\n`;
  message += `👥 Đã tham gia: ${stats.joinedQty}\n`;
  message += `👥 Tổng: ${stats.acceptedQty + stats.rejectedQty + stats.joinedQty}\n`;

  return { success: true, message, data: stats };
}

async function getParticipantStats(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.attemptId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID attempt" };
  }

  const stats = await statisticsService.fetchParticipantDetailStatistics(params.attemptId);

  let message = `📊 THỐNG KÊ ATTEMPT ID ${params.attemptId}\n`;
  message += `━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  message += `📸 Screenshots: ${stats.screenshotsQty}\n`;
  message += `⚙️ Processes đang chạy: ${stats.runningProcessesQty}\n`;
  message += `📝 Tổng processes: ${stats.totalProcesses}\n`;
  message += `⚠️ Vi phạm: ${stats.violationQty}\n`;

  return { success: true, message, data: stats };
}

async function getRoomManagementStats(
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  const stats = await statisticsService.fetchRoomManagementStatistics();

  let message = `📊 THỐNG KÊ QUẢN LÝ PHÒNG\n`;
  message += `━━━━━━━━━━━━━━━━━━━━━━\n`;
  message += `🚪 Phòng đang mở: ${stats.openingRoomsQty}\n`;
  message += `👥 Tổng attempts: ${stats.attemptsQty}\n`;
  message += `⚠️ Tổng vi phạm: ${stats.violationsQty}\n`;

  return { success: true, message, data: stats };
}

// ========== PARTICIPANT METHODS ==========

async function addParticipant(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.contestId || !params.sbd || !params.fullName) {
    return { success: false, message: "❌ Cần có contestId, sbd và fullName" };
  }

  const result = await contestSbdService.createContestLabel({
    contestId: params.contestId,
    sbd: params.sbd,
    fullName: params.fullName,
  });

  return {
    success: true,
    message: `✅ Đã thêm thí sinh ${params.fullName} (SBD: ${params.sbd}) vào cuộc thi ID ${params.contestId}`,
    data: result,
  };
}

async function listParticipants(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.contestId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID cuộc thi" };
  }

  const contest = await contestService.fetchContestDetail(params.contestId);
  if (!contest) {
    return { success: false, message: `❌ Không tìm thấy cuộc thi ID ${params.contestId}` };
  }

  return {
    success: true,
    message: `ℹ️ Để xem danh sách thí sinh của cuộc thi ${params.contestId}, vui lòng sử dụng chức năng xem chi tiết cuộc thi.`,
    data: contest,
  };
}

// ========== ATTEMPT METHODS ==========

async function listAttempts(
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  return {
    success: false,
    message: "ℹ️ Để xem attempts, vui lòng chỉ định cuộc thi hoặc phòng cụ thể",
  };
}

async function listAttemptsByContest(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.contestId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID cuộc thi" };
  }

  const attempts = await attemptService.fetchAttemptsByContest(params.contestId);
  
  if (!attempts || attempts.length === 0) {
    return { success: true, message: `📋 Cuộc thi ID ${params.contestId} chưa có attempt nào.` };
  }

  let message = `📝 Attempts của cuộc thi ID ${params.contestId} (Tổng: ${attempts.length}):\n\n`;
  attempts.slice(0, 20).forEach((attempt) => {
    message += `👤 Attempt ID: ${attempt.id}\n`;
    message += `   🆔 SBD: ${attempt.sbd}\n`;
    message += `   📊 Trạng thái: ${attempt.status}\n`;
    message += `   🌐 IP: ${attempt.ipAddress || "N/A"}\n\n`;
  });

  if (attempts.length > 20) {
    message += `... và ${attempts.length - 20} attempts khác\n`;
  }

  return { success: true, message, data: attempts };
}

async function listAttemptsByRoom(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.roomId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID phòng" };
  }

  const attempts = await attemptService.fetchAttemptsByRoom(params.roomId);
  
  if (!attempts || attempts.length === 0) {
    return { success: true, message: `📋 Phòng ID ${params.roomId} chưa có attempt nào.` };
  }

  let message = `📝 Attempts của phòng ID ${params.roomId} (Tổng: ${attempts.length}):\n\n`;
  attempts.forEach((attempt) => {
    message += `👤 Attempt ID: ${attempt.id}\n`;
    message += `   🆔 SBD: ${attempt.sbd}\n`;
    message += `   📊 Trạng thái: ${attempt.status}\n`;
    message += `   🌐 IP: ${attempt.ipAddress || "N/A"}\n\n`;
  });

  return { success: true, message, data: attempts };
}

async function getAttemptDetail(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.attemptId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID attempt" };
  }

  const attempt = await attemptService.fetchAttemptById(params.attemptId);
  if (!attempt) {
    return { success: false, message: `❌ Không tìm thấy attempt ID ${params.attemptId}` };
  }

  let message = `👤 CHI TIẾT ATTEMPT ID: ${attempt.id}\n`;
  message += `🆔 SBD: ${attempt.sbd}\n`;
  message += `🏆 Contest ID: ${attempt.contestId}\n`;
  message += `🚪 Room ID: ${attempt.roomId}\n`;
  message += `📊 Trạng thái: ${attempt.status}\n`;
  message += `🌐 IP: ${attempt.ipAddress || "N/A"}\n`;
  message += `📍 Vị trí: ${attempt.location || "N/A"}\n`;
  if (attempt.startedAt) {
    message += `🕐 Bắt đầu: ${new Date(attempt.startedAt).toLocaleString("vi-VN")}\n`;
  }
  if (attempt.endedAt) {
    message += `🕐 Kết thúc: ${new Date(attempt.endedAt).toLocaleString("vi-VN")}\n`;
  }

  return { success: true, message, data: attempt };
}

// ========== AUDIT LOG METHODS ==========

async function listAuditLogs(
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  const auditLogs = await auditLogService.fetchAuditLogs({ page: 1, pageSize: 20 });
  
  if (!auditLogs || !auditLogs.data || auditLogs.data.length === 0) {
    return { success: true, message: "📋 Chưa có audit log nào." };
  }

  let message = `📜 Audit Logs (Trang 1/${auditLogs.totalPages}, Tổng: ${auditLogs.total}):\n\n`;
  auditLogs.data.forEach((log) => {
    message += `📝 Log ID: ${log.id}\n`;
    message += `   Loại: ${log.type}\n`;
    message += `   Attempt: ${log.attemptId}\n`;
    message += `   ⏰ ${new Date(log.createdAt).toLocaleString("vi-VN")}\n\n`;
  });

  return { success: true, message, data: auditLogs };
}

async function listAuditLogsByAttempt(
  params: IntentAnalysis["parameters"],
  thinkingSteps?: ThinkingStep[],
  stepCounter?: number
): Promise<AgentResponse> {
  const steps = thinkingSteps || [];
  let currentStep = stepCounter || 1;
  if (!params.attemptId) {
    return { success: false, message: "❌ Vui lòng cung cấp ID attempt" };
  }

  const auditLogs = await auditLogService.fetchAttemptAuditData(params.attemptId);
  
  // Note: fetchAttemptAuditData returns AttemptAuditData, not array
  return {
    success: true,
    message: `📜 Đã lấy audit logs của Attempt ${params.attemptId}`,
    data: auditLogs,
  };
}

// ANALYSIS FUNCTIONS
async function analyzeContests(
  params: IntentAnalysis["parameters"],
  thinkingSteps: ThinkingStep[],
  stepCounter: number
): Promise<AgentResponse> {
  let currentStep = stepCounter;
  const steps = thinkingSteps || [];
  const analysisType = params.analysisType || "general";

  try {
    // Bước 1: Lấy danh sách cuộc thi
    steps.push({
      step: currentStep++,
      type: "api_call",
      content: "Gọi API lấy danh sách cuộc thi để phân tích",
      apiEndpoint: "/api/Contest",
      apiMethod: "GET",
      timestamp: new Date(),
    });

    const contests = await contestService.fetchContests();

    if (steps.length > 0) {
      const lastStep = steps[steps.length - 1];
      if (lastStep.type === "api_call") {
        lastStep.apiResult = { count: contests?.length || 0, success: true };
      }
    }

    steps.push({
      step: currentStep++,
      type: "reasoning",
      content: `Đã nhận được ${contests?.length || 0} cuộc thi từ API`,
      timestamp: new Date(),
    });

    if (!contests || contests.length === 0) {
      steps.push({
        step: currentStep++,
        type: "decision",
        content: "Không có cuộc thi nào để phân tích",
        timestamp: new Date(),
      });
      return {
        success: true,
        message: "📋 Chưa có cuộc thi nào để phân tích.",
        thinkingSteps: steps,
      };
    }

    // Bước 2: Phân tích dữ liệu
    steps.push({
      step: currentStep++,
      type: "thinking",
      content: `Bắt đầu phân tích ${contests.length} cuộc thi với loại: ${analysisType}`,
      timestamp: new Date(),
    });

    let message = "";
    let resultData: any = null;

    switch (analysisType) {
      case "find_shortest_name":
        const shortestContest = contests.reduce((shortest, current) => {
          return current.name.length < shortest.name.length ? current : shortest;
        }, contests[0]);

        steps.push({
          step: currentStep++,
          type: "reasoning",
          content: `Đã tìm thấy cuộc thi có tên ngắn nhất: "${shortestContest.name}" (${shortestContest.name.length} ký tự)`,
          timestamp: new Date(),
        });

        message = `🔍 KẾT QUẢ PHÂN TÍCH:\n\n`;
        message += `📋 Tổng số cuộc thi: ${contests.length}\n\n`;
        message += `🏆 CUỘC THI CÓ TÊN NGẮN NHẤT:\n`;
        message += `   • Tên: ${shortestContest.name}\n`;
        message += `   • Độ dài: ${shortestContest.name.length} ký tự\n`;
        message += `   • ID: ${shortestContest.id}\n`;
        if (shortestContest.description) {
          message += `   • Mô tả: ${shortestContest.description}\n`;
        }

        resultData = shortestContest;
        break;

      case "find_longest_name":
        const longestContest = contests.reduce((longest, current) => {
          return current.name.length > longest.name.length ? current : longest;
        }, contests[0]);

        steps.push({
          step: currentStep++,
          type: "reasoning",
          content: `Đã tìm thấy cuộc thi có tên dài nhất: "${longestContest.name}" (${longestContest.name.length} ký tự)`,
          timestamp: new Date(),
        });

        message = `🔍 KẾT QUẢ PHÂN TÍCH:\n\n`;
        message += `📋 Tổng số cuộc thi: ${contests.length}\n\n`;
        message += `🏆 CUỘC THI CÓ TÊN DÀI NHẤT:\n`;
        message += `   • Tên: ${longestContest.name}\n`;
        message += `   • Độ dài: ${longestContest.name.length} ký tự\n`;
        message += `   • ID: ${longestContest.id}\n`;
        if (longestContest.description) {
          message += `   • Mô tả: ${longestContest.description}\n`;
        }

        resultData = longestContest;
        break;

      case "count":
        steps.push({
          step: currentStep++,
          type: "reasoning",
          content: `Đã đếm được ${contests.length} cuộc thi`,
          timestamp: new Date(),
        });

        message = `📊 SỐ LƯỢNG CUỘC THI: ${contests.length}`;
        resultData = { count: contests.length, contests };
        break;

      case "general":
      default:
        // Phân tích tổng quan
        const nameLengths = contests.map(c => c.name.length);
        const avgLength = nameLengths.reduce((a, b) => a + b, 0) / nameLengths.length;
        const minLength = Math.min(...nameLengths);
        const maxLength = Math.max(...nameLengths);

        steps.push({
          step: currentStep++,
          type: "reasoning",
          content: `Đã phân tích: ${contests.length} cuộc thi, độ dài tên trung bình: ${avgLength.toFixed(1)} ký tự`,
          timestamp: new Date(),
        });

        message = `🔍 PHÂN TÍCH TỔNG QUAN DANH SÁCH CUỘC THI:\n\n`;
        message += `📊 Tổng số: ${contests.length} cuộc thi\n`;
        message += `📏 Độ dài tên:\n`;
        message += `   • Ngắn nhất: ${minLength} ký tự\n`;
        message += `   • Dài nhất: ${maxLength} ký tự\n`;
        message += `   • Trung bình: ${avgLength.toFixed(1)} ký tự\n\n`;
        message += `📋 Danh sách:\n`;
        contests.forEach((contest, index) => {
          message += `   ${index + 1}. ${contest.name} (ID: ${contest.id}, ${contest.name.length} ký tự)\n`;
        });

        resultData = {
          total: contests.length,
          minLength,
          maxLength,
          avgLength: parseFloat(avgLength.toFixed(1)),
          contests,
        };
        break;
    }

    steps.push({
      step: currentStep++,
      type: "decision",
      content: "Hoàn thành phân tích và format kết quả",
      timestamp: new Date(),
    });

    return {
      success: true,
      message,
      data: resultData,
      thinkingSteps: steps,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    steps.push({
      step: currentStep++,
      type: "decision",
      content: `Lỗi khi phân tích: ${errorMsg}`,
      timestamp: new Date(),
    });
    return {
      success: false,
      message: `❌ Lỗi khi phân tích: ${errorMsg}`,
      thinkingSteps: steps,
    };
  }
}

