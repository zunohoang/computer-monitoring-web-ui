import React, { useState, useRef, useEffect } from "react";
import {
  Card,
  Input,
  Button,
  Space,
  Typography,
  Spin,
  Alert,
  Divider,
  Empty,
} from "antd";
import { SendOutlined, RobotOutlined, UserOutlined, InfoCircleOutlined } from "@ant-design/icons";
import { processCommand } from "../../services/aiAgentService";

const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL || "gemini-2.5-flash";

const { TextArea } = Input;
const { Title, Paragraph } = Typography;

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  data?: unknown; // Dữ liệu kèm theo từ AI response
}

const AIAgent: React.FC = () => {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const handleSend = async () => {
    if (!prompt.trim()) {
      return;
    }

    const userMessage: Message = {
      role: "user",
      content: prompt.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setPrompt("");
    setLoading(true);
    setError(null);

    try {
      // Sử dụng AI Agent service để xử lý lệnh
      const response = await processCommand(userMessage.content);
      
      const assistantMessage: Message = {
        role: "assistant",
        content: response.message,
        timestamp: new Date(),
        data: response.data, // Lưu data để tạo link
      };
      setMessages((prev) => [...prev, assistantMessage]);
      
      // Nếu có lỗi, hiển thị error
      if (!response.success) {
        setError(response.message);
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Đã xảy ra lỗi không xác định";
      setError(errorMessage);
      const errorMsg: Message = {
        role: "assistant",
        content: `Lỗi: ${errorMessage}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearMessages = () => {
    setMessages([]);
    setError(null);
  };

  // Auto scroll xuống dưới cùng khi có tin nhắn mới hoặc loading state thay đổi
  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Render message với các link có thể click
  const renderMessageContent = (content: string, data?: unknown) => {
    // Parse content để tìm các ID và tạo link
    const parts: (string | React.ReactElement)[] = [];
    let lastIndex = 0;
    
    // Pattern để tìm các ID trong message
    const patterns = [
      { regex: /(?:ID|id|contestId|roomId|attemptId|violationId):\s*(\d+)/gi, type: 'id' },
      { regex: /(?:cuộc thi|contest)\s+ID\s*(\d+)/gi, type: 'contest' },
      { regex: /(?:phòng|room)\s+ID\s*(\d+)/gi, type: 'room' },
      { regex: /(?:attempt|thí sinh)\s+ID\s*(\d+)/gi, type: 'attempt' },
      { regex: /(?:vi phạm|violation)\s+ID\s*(\d+)/gi, type: 'violation' },
    ];

    // Tìm tất cả matches
    const matches: Array<{ index: number; length: number; id: string; type: string }> = [];
    patterns.forEach(pattern => {
      const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
      let match;
      while ((match = regex.exec(content)) !== null) {
        matches.push({
          index: match.index,
          length: match[0].length,
          id: match[1],
          type: pattern.type === 'id' ? 'auto' : pattern.type
        });
      }
    });

    // Sort matches by index
    matches.sort((a, b) => a.index - b.index);

    // Nếu có data, ưu tiên dùng data để tạo link chính xác hơn
    if (data) {
      const dataObj = data as Record<string, unknown>;
      // Contest
      if (dataObj.id && dataObj.name && !dataObj.accessCode) {
        parts.push(
          <span key="text">{content.substring(0, content.indexOf('ID:'))}</span>,
          <a
            key="link"
            href={`/contests/${dataObj.id}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#1890ff', textDecoration: 'underline', cursor: 'pointer' }}
          >
            {String(dataObj.name)} (ID: {String(dataObj.id)})
          </a>
        );
        return <>{parts}</>;
      }
      // Room
      if (dataObj.id && dataObj.accessCode) {
        parts.push(
          <span key="text">{content.substring(0, content.indexOf('ID:'))}</span>,
          <a
            key="link"
            href={`/rooms/${dataObj.id}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#1890ff', textDecoration: 'underline', cursor: 'pointer' }}
          >
            {String(dataObj.accessCode)} (ID: {String(dataObj.id)})
          </a>
        );
        return <>{parts}</>;
      }
      // Attempt
      if (dataObj.id && dataObj.sbd) {
        parts.push(
          <span key="text">{content.substring(0, content.indexOf('ID:'))}</span>,
          <a
            key="link"
            href={`/attempts/${dataObj.id}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#1890ff', textDecoration: 'underline', cursor: 'pointer' }}
          >
            Attempt {String(dataObj.id)} (SBD: {String(dataObj.sbd)})
          </a>
        );
        return <>{parts}</>;
      }
      // Array of items
      if (Array.isArray(data) && data.length > 0) {
        const firstItem = data[0] as Record<string, unknown>;
        // Contest array
        if (firstItem.name && !firstItem.accessCode) {
          return (
            <>
              {content.split('\n').map((line, idx) => {
                const contestMatch = line.match(/ID:\s*(\d+)/);
                if (contestMatch) {
                  const contestId = contestMatch[1];
                  const contest = (data as Array<Record<string, unknown>>).find((c) => c.id === parseInt(contestId));
                  if (contest) {
                    return (
                      <div key={idx}>
                        {line.replace(/ID:\s*\d+/, '').trim()}
                        {' '}
                        <a
                          href={`/contests/${contestId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: '#1890ff', textDecoration: 'underline', cursor: 'pointer' }}
                        >
                          {String(contest.name)} (ID: {contestId})
                        </a>
                      </div>
                    );
                  }
                }
                return <div key={idx}>{line}</div>;
              })}
            </>
          );
        }
        // Room array
        if (firstItem.accessCode) {
          return (
            <>
              {content.split('\n').map((line, idx) => {
                const roomMatch = line.match(/ID:\s*(\d+)/);
                if (roomMatch) {
                  const roomId = roomMatch[1];
                  const room = (data as Array<Record<string, unknown>>).find((r) => r.id === parseInt(roomId));
                  if (room) {
                    return (
                      <div key={idx}>
                        {line.replace(/ID:\s*\d+/, '').trim()}
                        {' '}
                        <a
                          href={`/rooms/${roomId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: '#1890ff', textDecoration: 'underline', cursor: 'pointer' }}
                        >
                          {String(room.accessCode)} (ID: {roomId})
                        </a>
                      </div>
                    );
                  }
                }
                return <div key={idx}>{line}</div>;
              })}
            </>
          );
        }
        // Attempt array
        if (firstItem.sbd !== undefined) {
          return (
            <>
              {content.split('\n').map((line, idx) => {
                const attemptMatch = line.match(/Attempt ID:\s*(\d+)/);
                if (attemptMatch) {
                  const attemptId = attemptMatch[1];
                  const attempt = (data as Array<Record<string, unknown>>).find((a) => a.id === parseInt(attemptId));
                  if (attempt) {
                    return (
                      <div key={idx}>
                        {line.replace(/Attempt ID:\s*\d+/, '').trim()}
                        {' '}
                        <a
                          href={`/attempts/${attemptId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: '#1890ff', textDecoration: 'underline', cursor: 'pointer' }}
                        >
                          Attempt {attemptId} (SBD: {String(attempt.sbd)})
                        </a>
                      </div>
                    );
                  }
                }
                return <div key={idx}>{line}</div>;
              })}
            </>
          );
        }
      }
    }

    // Fallback: parse từ content text
    if (matches.length === 0) {
      return <>{content}</>;
    }

    // Build parts với links
    matches.forEach((match, idx) => {
      // Add text before match
      if (match.index > lastIndex) {
        parts.push(content.substring(lastIndex, match.index));
      }
      
      // Determine route based on context
      let route = '';
      if (match.type === 'contest' || (match.type === 'auto' && content.toLowerCase().includes('cuộc thi'))) {
        route = `/contests/${match.id}`;
      } else if (match.type === 'room' || (match.type === 'auto' && content.toLowerCase().includes('phòng'))) {
        route = `/rooms/${match.id}`;
      } else if (match.type === 'attempt' || (match.type === 'auto' && content.toLowerCase().includes('attempt'))) {
        route = `/attempts/${match.id}`;
      } else if (match.type === 'violation' || (match.type === 'auto' && content.toLowerCase().includes('vi phạm'))) {
        // Violations không có detail page, chỉ có list page
        route = `/violations`;
      } else {
        // Default: try to detect from context
        if (content.toLowerCase().includes('contest') || content.toLowerCase().includes('cuộc thi')) {
          route = `/contests/${match.id}`;
        } else if (content.toLowerCase().includes('room') || content.toLowerCase().includes('phòng')) {
          route = `/rooms/${match.id}`;
        } else if (content.toLowerCase().includes('attempt') || content.toLowerCase().includes('thí sinh')) {
          route = `/attempts/${match.id}`;
        }
      }

      if (route) {
        parts.push(
          <a
            key={`link-${idx}`}
            href={route}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#1890ff', textDecoration: 'underline', cursor: 'pointer' }}
          >
            {content.substring(match.index, match.index + match.length)}
          </a>
        );
      } else {
        parts.push(content.substring(match.index, match.index + match.length));
      }
      
      lastIndex = match.index + match.length;
    });

    // Add remaining text
    if (lastIndex < content.length) {
      parts.push(content.substring(lastIndex));
    }

    return <>{parts}</>;
  };

  return (
    <div>
      <Space style={{ marginBottom: 16, width: "100%", justifyContent: "space-between" }}>
        <Title level={2} style={{ margin: 0 }}>
          <RobotOutlined /> AI Agent (Gemini)
        </Title>
        <Alert
          message={`Model: ${GEMINI_MODEL}`}
          type="info"
          icon={<InfoCircleOutlined />}
          showIcon
          style={{ fontSize: 12 }}
        />
      </Space>

      {error && (
        <Alert
          message="Lỗi"
          description={
            <div style={{ whiteSpace: "pre-line" }}>
              {error}
            </div>
          }
          type="error"
          showIcon
          closable
          onClose={() => setError(null)}
          style={{ marginBottom: 16 }}
        />
      )}

      <Card>
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          {/* Chat Messages */}
          <div
            ref={messagesContainerRef}
            style={{
              minHeight: 400,
              maxHeight: 600,
              overflowY: "auto",
              padding: 16,
              backgroundColor: "#f5f5f5",
              borderRadius: 8,
              border: "1px solid #d9d9d9",
            }}
          >
            {messages.length === 0 ? (
              <Empty
                description="Chưa có tin nhắn nào. Hãy bắt đầu cuộc trò chuyện với AI!"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ) : (
              <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                {messages.map((message, index) => (
                  <div key={index}>
                    <div
                      style={{
                        display: "flex",
                        gap: 12,
                        alignItems: "flex-start",
                        flexDirection: message.role === "user" ? "row-reverse" : "row",
                      }}
                    >
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor:
                            message.role === "user" ? "#1890ff" : "#52c41a",
                          color: "white",
                          flexShrink: 0,
                        }}
                      >
                        {message.role === "user" ? (
                          <UserOutlined />
                        ) : (
                          <RobotOutlined />
                        )}
                      </div>
                      <div
                        style={{
                          flex: 1,
                          backgroundColor: "white",
                          padding: 12,
                          borderRadius: 8,
                          boxShadow: "0 1px 2px rgba(0,0,0,0.1)",
                          maxWidth: "80%",
                        }}
                      >
                        <Paragraph
                          style={{
                            margin: 0,
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                          }}
                        >
                          {message.role === "assistant" 
                            ? renderMessageContent(message.content, message.data)
                            : message.content
                          }
                        </Paragraph>
                        <div
                          style={{
                            fontSize: 12,
                            color: "#8c8c8c",
                            marginTop: 8,
                          }}
                        >
                          {message.timestamp.toLocaleTimeString("vi-VN")}
                        </div>
                      </div>
                    </div>
                    {index < messages.length - 1 && (
                      <Divider style={{ margin: "16px 0" }} />
                    )}
                  </div>
                ))}
                {loading && (
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: "#52c41a",
                        color: "white",
                      }}
                    >
                      <RobotOutlined />
                    </div>
                    <Spin size="small" />
                    <span style={{ color: "#8c8c8c" }}>AI đang suy nghĩ...</span>
                  </div>
                )}
                {/* Invisible div để scroll đến */}
                <div ref={messagesEndRef} />
              </Space>
            )}
          </div>

          {/* Input Area */}
          <Space.Compact style={{ width: "100%" }}>
            <TextArea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ví dụ: 'Xem danh sách cuộc thi', 'Tạo cuộc thi Kiểm tra giữa kỳ', 'Xem thống kê tổng quan'... (Nhấn Enter để gửi, Shift+Enter để xuống dòng)"
              autoSize={{ minRows: 2, maxRows: 6 }}
              disabled={loading}
              style={{ flex: 1 }}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={handleSend}
              loading={loading}
              disabled={!prompt.trim()}
              style={{ height: "auto" }}
            >
              Gửi
            </Button>
          </Space.Compact>

          {messages.length > 0 && (
            <Button onClick={clearMessages} danger>
              Xóa lịch sử
            </Button>
          )}
        </Space>
      </Card>
    </div>
  );
};

export default AIAgent;

