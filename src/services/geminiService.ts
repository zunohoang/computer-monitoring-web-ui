import { GoogleGenAI } from "@google/genai";

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";
// Sử dụng model miễn phí: gemini-1.5-flash hoặc gemini-pro
// Có thể thay đổi model qua biến môi trường VITE_GEMINI_MODEL
const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL || "gemini-2.5-flash";

// Khởi tạo GoogleGenAI instance
// Nếu không truyền apiKey, package sẽ tự động lấy từ environment variable GOOGLE_API_KEY hoặc GEMINI_API_KEY
const ai = new GoogleGenAI(
  GEMINI_API_KEY ? { apiKey: GEMINI_API_KEY } : {}
);

export async function generateContent(prompt: string): Promise<string> {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY chưa được cấu hình. Vui lòng thêm VITE_GEMINI_API_KEY vào file .env");
  }

  if (!prompt || prompt.trim() === "") {
    throw new Error("Prompt không được để trống");
  }

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt.trim(),
    });

    // Kiểm tra response
    if (!response) {
      throw new Error("Không nhận được phản hồi từ AI");
    }

    // Lấy text từ response
    const text = response.text || "";

    if (!text || text.trim() === "") {
      throw new Error("AI không trả về nội dung. Có thể do nội dung bị lọc hoặc lỗi từ API.");
    }

    return text;
  } catch (error) {
    // Xử lý các loại lỗi
    let errorMessage = "Đã xảy ra lỗi khi gọi Gemini API";

    if (error instanceof Error) {
      errorMessage = error.message;

      // Xử lý lỗi quota cụ thể
      if (
        errorMessage.includes("quota") ||
        errorMessage.includes("Quota exceeded") ||
        errorMessage.includes("RESOURCE_EXHAUSTED")
      ) {
        errorMessage =
          `Đã vượt quá hạn mức API cho model ${GEMINI_MODEL}.\n\n` +
          `Giải pháp:\n` +
          `1. Kiểm tra quota tại: https://ai.dev/usage?tab=rate-limit\n` +
          `2. Đổi sang model miễn phí: Thêm VITE_GEMINI_MODEL=gemini-1.5-flash vào file .env\n` +
          `3. Hoặc nâng cấp gói API của bạn\n\n` +
          `Chi tiết lỗi: ${errorMessage}`;
      }

      // Xử lý lỗi authentication
      if (
        errorMessage.includes("API key") ||
        errorMessage.includes("authentication") ||
        errorMessage.includes("UNAUTHENTICATED")
      ) {
        errorMessage =
          `Lỗi xác thực API key.\n` +
          `Vui lòng kiểm tra lại VITE_GEMINI_API_KEY trong file .env\n\n` +
          `Chi tiết: ${errorMessage}`;
      }

      // Xử lý lỗi content blocked
      if (
        errorMessage.includes("blocked") ||
        errorMessage.includes("SAFETY") ||
        errorMessage.includes("safety")
      ) {
        errorMessage =
          `Nội dung bị chặn bởi bộ lọc an toàn.\n` +
          `Vui lòng thử lại với câu hỏi khác.\n\n` +
          `Chi tiết: ${errorMessage}`;
      }
    } else if (typeof error === "string") {
      errorMessage = error;
    }

    throw new Error(errorMessage);
  }
}
