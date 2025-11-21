import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Card,
  Descriptions,
  Button,
  Table,
  Tag,
  Row,
  Col,
  Statistic,
  Tabs,
  Empty,
  Spin,
  Result,
  Image,
  Space,
  Pagination,
  Popconfirm,
  Input,
  Select,
} from "antd";
import { message } from "antd";
import type { TabsProps } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowLeftOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  PlayCircleOutlined,
  StopOutlined,
  PictureOutlined,
  ReloadOutlined,
  CameraOutlined,
  PoweroffOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as XLSX from "xlsx";
import AuditTimeline from "../../components/Attempt/AuditTimeline";
import WebRTCStream from "../../components/WebRTCStream/WebRTCStream";
import { fetchAttemptById } from "../../services/attemptService";
import { fetchViolationsByAttempt } from "../../services/violationService";
import {
  searchProcesses,
  killProcessByPid,
  killProcessByName,
} from "../../services/processService";
import { fetchAuditLogs } from "../../services/auditLogService";
import { fetchAttemptScreenshots } from "../../services/uploadService";
import { useSignalR } from "../../contexts/SignalRContext";
import type {
  Attempt,
  Process,
  Violation,
  PaginatedResult,
  AuditLog,
  AttemptScreenshots,
  ScreenshotInfo,
} from "../../types";

const AttemptDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { connection, isConnected } = useSignalR();
  const queryClient = useQueryClient();

  const attemptId = Number(id);
  const isValidId = Number.isFinite(attemptId) && attemptId > 0;

  const [killingPid, setKillingPid] = useState<number | null>(null);
  const [requestingScreenshot, setRequestingScreenshot] = useState(false);
  const [killingName, setKillingName] = useState<string | null>(null);
  const [screenshotPage, setScreenshotPage] = useState(1);
  const [processStatusFilter, setProcessStatusFilter] = useState<string | undefined>();
  const [processSearchValue, setProcessSearchValue] = useState("");
  const [processKeyword, setProcessKeyword] = useState<string | undefined>();
  const previousConnectedRef = useRef<boolean | null>(null);
  const SCREENSHOT_PAGE_SIZE = 9;
  
  useEffect(() => {
    setScreenshotPage(1);
    setProcessStatusFilter(undefined);
    setProcessSearchValue("");
    setProcessKeyword(undefined);
  }, [attemptId]);

  const attemptQuery = useQuery<Attempt>({
    queryKey: ["attempt-detail", attemptId],
    queryFn: () => fetchAttemptById(attemptId),
    enabled: isValidId,
  });

  const violationsQuery = useQuery<Violation[]>({
    queryKey: ["attempt-violations", attemptId],
    queryFn: () => fetchViolationsByAttempt(attemptId),
    enabled: isValidId,
  });

  const processesQuery = useQuery<PaginatedResult<Process>>({
    queryKey: ["attempt-processes", attemptId, { status: processStatusFilter, keyword: processKeyword }],
    queryFn: () =>
      searchProcesses({
        attemptId,
        page: 1,
        pageSize: 200,
        status: processStatusFilter,
        name: processKeyword,
      }),
    enabled: isValidId,
  });

  const auditLogsQuery = useQuery<PaginatedResult<AuditLog>>({
    queryKey: ["attempt-audit-logs", attemptId],
    queryFn: () =>
      fetchAuditLogs({
        attemptId,
        page: 1,
        pageSize: 50,
      }),
    enabled: isValidId,
  });

  const screenshotsQuery = useQuery<AttemptScreenshots>({
    queryKey: ["attempt-screenshots", attemptId, screenshotPage],
    queryFn: () =>
      fetchAttemptScreenshots(attemptId, screenshotPage, SCREENSHOT_PAGE_SIZE),
    enabled: isValidId,
    placeholderData: (previousData) => previousData,
  });

  const attempt = attemptQuery.data;
  const attemptViolations = violationsQuery.data ?? [];
  const attemptProcesses = processesQuery.data?.data ?? [];
  const normalizedProcesses = useMemo(
    () =>
      attemptProcesses.map((process) => ({
        ...process,
        status: (process.status ?? "").toLowerCase(),
        startTime: process.startTime ?? process.startedAt ?? undefined,
        endTime: process.endTime ?? process.endedAt ?? undefined,
      })),
    [attemptProcesses]
  );
  const attemptLogs = auditLogsQuery.data?.data ?? [];
  const screenshotData = screenshotsQuery.data;
  const screenshots = screenshotData?.screenshots ?? [];
  const screenshotCount = screenshotData?.totalCount ?? 0;

  const runningProcessCount = useMemo(
    () =>
      normalizedProcesses.filter(
        (process) => (process.status ?? "").toLowerCase() === "running"
      ).length,
    [normalizedProcesses]
  );

  // Refetch dữ liệu khi SignalR reconnect để cập nhật trạng thái processes, violations, etc.
  useEffect(() => {
    if (!isValidId) {
      previousConnectedRef.current = null;
      return;
    }

    const previousState = previousConnectedRef.current;
    
    // Nếu chuyển từ disconnected (false) sang connected (true) - đây là reconnect
    // Chỉ refetch khi reconnect, không phải khi mount lần đầu (previousState === null)
    if (previousState === false && isConnected) {
      console.log("[AttemptDetail] SignalR reconnected, refetching all data for attemptId:", attemptId);
      
      // Refetch tất cả dữ liệu để cập nhật trạng thái mới nhất
      Promise.all([
        attemptQuery.refetch(),
        processesQuery.refetch(),
        violationsQuery.refetch(),
        auditLogsQuery.refetch(),
        screenshotsQuery.refetch(),
      ]).then(() => {
        console.log("[AttemptDetail] All data refetched after reconnect");
        message.info("Đã kết nối lại và cập nhật dữ liệu mới nhất");
      }).catch((error) => {
        console.error("[AttemptDetail] Error refetching data after reconnect:", error);
      });
    }

    // Cập nhật trạng thái previous
    previousConnectedRef.current = isConnected;
  }, [isConnected, attemptId, isValidId, attemptQuery, processesQuery, violationsQuery, auditLogsQuery, screenshotsQuery]);

  const handleBack = () => {
    if (attempt?.roomId) {
      navigate(`/rooms/${attempt.roomId}`);
    } else {
      navigate("/attempts");
    }
  };

  const formatDateTime = (value?: string) =>
    value ? new Date(value).toLocaleString("vi-VN") : "-";

  const handleKillProcess = async (process: Process) => {
    const targetAttemptId = attempt?.id ?? attemptId;
    if (!targetAttemptId) {
      message.error("Không xác định được attempt để gửi yêu cầu");
      return;
    }
    try {
      setKillingPid(process.pid);
      await killProcessByPid(targetAttemptId, process.pid);
      message.success(`Đã gửi yêu cầu dừng tiến trình ${process.name}`);
      await processesQuery.refetch();
    } catch (error) {
      message.error((error as Error)?.message ?? "Không thể gửi yêu cầu");
    } finally {
      setKillingPid(null);
    }
  };

  const handleKillProcessByName = async (process: Process) => {
    const targetAttemptId = attempt?.id ?? attemptId;
    if (!targetAttemptId) {
      message.error("Không xác định được attempt để gửi yêu cầu");
      return;
    }
    if (!process.name) {
      message.error("Không xác định được tên tiến trình");
      return;
    }
    try {
      setKillingName(process.name);
      await killProcessByName(targetAttemptId, process.name);
      message.success(`Đã gửi yêu cầu dừng tất cả tiến trình ${process.name}`);
      await processesQuery.refetch();
    } catch (error) {
      message.error((error as Error)?.message ?? "Không thể gửi yêu cầu");
    } finally {
      setKillingName(null);
    }
  };

  const handleRefreshScreenshots = () => {
    screenshotsQuery.refetch();
  };

  const handleProcessStatusChange = (value: string | undefined) => {
    setProcessStatusFilter(value);
  };

  const handleProcessSearch = (value: string) => {
    const trimmed = value.trim();
    setProcessKeyword(trimmed || undefined);
  };

  const handleRequestScreenshot = async () => {
    if (!connection || !isConnected) {
      message.warning("SignalR chưa sẵn sàng, vui lòng thử lại sau");
      return;
    }
    try {
      setRequestingScreenshot(true);
      await connection.invoke("RequestScreenshot", attemptId);
      message.success("Đã gửi yêu cầu chụp ảnh màn hình");
    } catch (error) {
      message.error((error as Error)?.message ?? "Không thể gửi yêu cầu chụp ảnh");
    } finally {
      setRequestingScreenshot(false);
    }
  };

  const handleExportReport = () => {
    if (!attempt) {
      message.warning("Chưa có dữ liệu để xuất báo cáo");
      return;
    }

    try {
      const wb = XLSX.utils.book_new();
      const allData: (string | number)[][] = [];

      // Header
      allData.push(["BÁO CÁO BÀI LÀM CỦA THÍ SINH"]);
      allData.push([]);

      // Thông tin thí sinh
      allData.push(["THÔNG TIN THÍ SINH"]);
      allData.push(["ID", attempt.id]);
      allData.push(["Mã sinh viên (SBD)", attempt.sbd]);
      allData.push(["Họ tên", attempt.fullName || "Chưa cập nhật"]);
      allData.push(["Địa chỉ IP", attempt.ipAddress || "-"]);
      allData.push(["Vị trí", attempt.location || "-"]);
      allData.push(["Phòng thi", attempt.roomAccessCode || `#${attempt.roomId}` || "N/A"]);
      allData.push(["Trạng thái", attempt.status || "Không rõ"]);
      allData.push(["Thời gian bắt đầu", attempt.startedAt ? formatDateTime(attempt.startedAt) : "-"]);
      allData.push(["Thời gian kết thúc", attempt.endedAt ? formatDateTime(attempt.endedAt) : "Chưa kết thúc"]);
      allData.push(["Tổng số vi phạm", attemptViolations.length]);
      allData.push([]);
      allData.push([]);

      // Vi phạm
      allData.push(["DANH SÁCH VI PHẠM"]);
      if (attemptViolations.length > 0) {
        allData.push(["ID", "Mô tả", "Mức độ", "Trạng thái", "Thời gian", "Thời gian xử lý"]);
        attemptViolations.forEach((v) => {
          const severityText = v.severity === "high" ? "Cao" : v.severity === "medium" ? "Trung bình" : v.severity === "low" ? "Thấp" : v.severity || "Không rõ";
          allData.push([
            v.id,
            v.text || v.note || "",
            severityText,
            v.handled ? "Đã xử lý" : "Chưa xử lý",
            v.createdAt ? new Date(v.createdAt).toLocaleString("vi-VN") : "-",
            v.handledAt ? new Date(v.handledAt).toLocaleString("vi-VN") : "-",
          ]);
        });
      } else {
        allData.push(["Chưa có vi phạm nào"]);
      }
      allData.push([]);
      allData.push([]);

      // Tiến trình
      allData.push(["DANH SÁCH TIẾN TRÌNH"]);
      if (normalizedProcesses.length > 0) {
        allData.push(["ID", "PID", "Tên tiến trình", "Thời gian bắt đầu", "Thời gian kết thúc", "Trạng thái"]);
        normalizedProcesses.forEach((p) => {
          allData.push([
            p.id,
            p.pid,
            p.name,
            formatDateTime(p.startTime),
            formatDateTime(p.endTime),
            (p.status ?? "").toLowerCase() === "running" ? "Đang chạy" : "Đã dừng",
          ]);
        });
      } else {
        allData.push(["Chưa có dữ liệu tiến trình"]);
      }
      allData.push([]);
      allData.push([]);

      // Ảnh chụp màn hình
      allData.push(["DANH SÁCH ẢNH CHỤP MÀN HÌNH"]);
      if (screenshots.length > 0) {
        allData.push(["ID", "URL", "Thời gian"]);
        screenshots.forEach((s) => {
          allData.push([
            s.id,
            s.imageUrl || "-",
            s.createdAt ? new Date(s.createdAt).toLocaleString("vi-VN") : "-",
          ]);
        });
      } else {
        allData.push(["Chưa có ảnh chụp màn hình"]);
      }
      allData.push([]);
      allData.push([]);

      // Nhật ký kiểm tra
      allData.push(["NHẬT KÝ KIỂM TRA"]);
      if (attemptLogs.length > 0) {
        allData.push(["ID", "Loại", "Chi tiết", "Thời gian"]);
        attemptLogs.forEach((log) => {
          allData.push([
            log.id,
            log.type || "-",
            log.details || "-",
            log.createdAt ? new Date(log.createdAt).toLocaleString("vi-VN") : "-",
          ]);
        });
      } else {
        allData.push(["Chưa có nhật ký kiểm tra"]);
      }

      // Tạo sheet từ tất cả dữ liệu
      const ws = XLSX.utils.aoa_to_sheet(allData);
      XLSX.utils.book_append_sheet(wb, ws, "Báo cáo bài làm");

      // Xuất file
      const sanitizeFileName = (name: string) => {
        return name.replace(/[<>:"/\\|?*]/g, '_').trim();
      };
      const studentName = attempt.fullName ? sanitizeFileName(attempt.fullName) : "ThiSinh";
      const fileName = `BaoCao_BaiLam_SBD${attempt.sbd}_${studentName}_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName);
      message.success("Xuất báo cáo thành công!");
    } catch (error) {
      console.error("Lỗi khi xuất báo cáo:", error);
      message.error("Lỗi khi xuất báo cáo");
    }
  };

  // Lắng nghe event ScreenshotReceived từ SignalR để tự động refresh danh sách ảnh
  // Note: Listener chính được setup trong SignalRContext, ở đây chỉ refetch khi cần
  useEffect(() => {
    if (!connection || !isConnected) {
      return;
    }

    console.log("[AttemptDetail] Setting up ScreenshotReceived listener for attemptId:", attemptId);

    const handleScreenshotReceived = (payload: {
      attemptId: number;
      imageUrl: string;
      imageId: number;
      timestamp: string;
    }) => {
      console.log("[AttemptDetail] ScreenshotReceived event:", payload);
      // Chỉ refresh nếu event là cho attempt hiện tại
      if (payload.attemptId === attemptId) {
        console.log("[AttemptDetail] Screenshot received for current attempt, refreshing screenshots");
        // Invalidate đã được xử lý trong SignalRContext, ở đây chỉ refetch nếu đang ở trang 1
        if (screenshotPage === 1) {
          screenshotsQuery.refetch();
        }
      }
    };

    connection.on("ScreenshotReceived", handleScreenshotReceived);
    console.log("[AttemptDetail] ScreenshotReceived listener registered");

    return () => {
      console.log("[AttemptDetail] Cleaning up ScreenshotReceived listener");
      connection.off("ScreenshotReceived", handleScreenshotReceived);
    };
  }, [connection, isConnected, attemptId, screenshotPage, screenshotsQuery]);

  // Lắng nghe event AttemptReconnected để refresh dữ liệu khi attempt reconnect
  useEffect(() => {
    if (!connection || !isConnected) {
      return;
    }

    console.log("[AttemptDetail] Setting up AttemptReconnected listener for attemptId:", attemptId);

    const handleAttemptReconnected = (payload: {
      attemptId: number;
      deviceId: string;
      deviceName: string;
      ipAddress: string;
      userId: string;
      username: string;
      connectionId: string;
      previousConnectionId?: string;
      timestamp: string;
      message: string;
    }) => {
      console.log("[AttemptDetail] AttemptReconnected event:", payload);
      // Chỉ refresh nếu event là cho attempt hiện tại
      if (payload.attemptId === attemptId) {
        console.log("[AttemptDetail] Attempt reconnected, refetching all data for attemptId:", attemptId);
        // Refetch tất cả dữ liệu để cập nhật trạng thái mới nhất
        Promise.all([
          attemptQuery.refetch(),
          processesQuery.refetch(),
          violationsQuery.refetch(),
          auditLogsQuery.refetch(),
          screenshotsQuery.refetch(),
        ]).then(() => {
          console.log("[AttemptDetail] All data refetched after attempt reconnect");
          message.info(payload.message);
        }).catch((error) => {
          console.error("[AttemptDetail] Error refetching data after attempt reconnect:", error);
        });
      } else {
        console.log("[AttemptDetail] Attempt reconnected for different attempt, ignoring");
      }
    };

    connection.on("AttemptReconnected", handleAttemptReconnected);
    console.log("[AttemptDetail] AttemptReconnected listener registered");

    return () => {
      console.log("[AttemptDetail] Cleaning up AttemptReconnected listener");
      connection.off("AttemptReconnected", handleAttemptReconnected);
    };
  }, [connection, isConnected, attemptId, attemptQuery, processesQuery, violationsQuery, auditLogsQuery, screenshotsQuery, queryClient]);

  if (!isValidId) {
    return (
      <Result
        status="error"
        title="ID thí sinh không hợp lệ"
        extra={[
          <Button key="back" type="primary" onClick={() => navigate("/attempts")}>
            Quay lại danh sách
          </Button>,
        ]}
      />
    );
  }

  if (attemptQuery.isLoading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 320,
        }}
      >
        <Spin tip="Đang tải thông tin thí sinh..." size="large" />
      </div>
    );
  }

  if (attemptQuery.isError) {
    const error = attemptQuery.error as Error;
    return (
      <Result
        status="error"
        title="Không thể tải dữ liệu thí sinh"
        subTitle={error.message}
        extra={[
          <Button key="retry" type="primary" onClick={() => attemptQuery.refetch()}>
            Thử lại
          </Button>,
          <Button key="back" onClick={() => navigate("/attempts")}>
            Quay lại danh sách
          </Button>,
        ]}
      />
    );
  }

  if (!attempt) {
    return (
      <Result
        status="404"
        title="Không tìm thấy thí sinh"
        extra={[
          <Button key="attempts" type="primary" onClick={() => navigate("/attempts")}>
            Quay lại danh sách
          </Button>,
        ]}
      />
    );
  }

  const violationColumns: ColumnsType<Violation> = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 60,
    },
    {
      title: "Mô tả",
      dataIndex: "text",
      key: "text",
      ellipsis: true,
    },
    {
      title: "Mức độ",
      dataIndex: "severity",
      key: "severity",
      width: 120,
      render: (severity: string) => {
        const config = {
          high: { color: "red", text: "Cao" },
          medium: { color: "orange", text: "Trung bình" },
          low: { color: "blue", text: "Thấp" },
        };
        const { color, text } = config[severity as keyof typeof config] ?? {
          color: "default",
          text: severity ?? "Không rõ",
        };
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: "Trạng thái",
      dataIndex: "handled",
      key: "handled",
      width: 120,
      render: (handled: boolean) => (
        <Tag color={handled ? "green" : "orange"}>
          {handled ? "Đã xử lý" : "Chưa xử lý"}
        </Tag>
      ),
    },
    {
      title: "Thời gian",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 160,
      render: (date: string) => new Date(date).toLocaleString("vi-VN"),
    },
  ];

  const processColumns: ColumnsType<Process> = [
    {
      title: "PID",
      dataIndex: "pid",
      key: "pid",
      width: 80,
    },
    {
      title: "Tên tiến trình",
      dataIndex: "name",
      key: "name",
      render: (name: string) => <strong>{name}</strong>,
    },
    {
      title: "Thời gian bắt đầu",
      dataIndex: "startTime",
      key: "startTime",
      width: 180,
      render: (_: string, record) =>
        formatDateTime(record.startTime ?? record.startedAt),
    },
    {
      title: "Thời gian kết thúc",
      dataIndex: "endTime",
      key: "endTime",
      width: 180,
      render: (_: string, record) =>
        formatDateTime(record.endTime ?? record.endedAt),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 140,
      render: (status: string) => {
        const isRunning = (status ?? "").toLowerCase() === "running";
        return (
          <Tag
            color={isRunning ? "green" : "default"}
            icon={isRunning ? <PlayCircleOutlined /> : <StopOutlined />}
          >
            {isRunning ? "Đang chạy" : "Đã dừng"}
          </Tag>
        );
      },
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 150,
      render: (_, record) => (
        <Space size="small">
          <Popconfirm
            title="Dừng tiến trình theo PID"
            description={`Gửi yêu cầu dừng PID ${record.pid}?`}
            okText="Dừng"
            cancelText="Hủy"
            onConfirm={() => handleKillProcess(record)}
          >
            <Button
              type="link"
              danger
              icon={<PoweroffOutlined />}
              loading={killingPid === record.pid}
            >
              Kill PID
            </Button>
          </Popconfirm>
          <Popconfirm
            title="Dừng tất cả theo tên"
            description={`Gửi yêu cầu dừng tất cả ${record.name}?`}
            okText="Dừng"
            cancelText="Hủy"
            onConfirm={() => handleKillProcessByName(record)}
          >
            <Button
              type="link"
              danger
              icon={<PoweroffOutlined />}
              loading={killingName === record.name}
            >
              Kill name
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const tabItems: TabsProps["items"] = [
    {
      key: "overview",
      label: "Tổng quan",
      children: (
        <div>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={6}>
              <Card>
                <Statistic
                  title="Vi phạm"
                  value={attemptViolations.length}
                  prefix={<WarningOutlined />}
                  valueStyle={{
                    color: attemptViolations.length > 0 ? "#ff4d4f" : "#52c41a",
                  }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card>
                <Statistic
                  title="Tiến trình"
                  value={normalizedProcesses.length}
                  prefix={<PlayCircleOutlined />}
                  valueStyle={{ color: "#1890ff" }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card>
                <Statistic
                  title="Đang chạy"
                  value={runningProcessCount}
                  prefix={<CheckCircleOutlined />}
                  valueStyle={{ color: "#52c41a" }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card>
                <Statistic
                  title="Ảnh chụp"
                  value={screenshotCount}
                  prefix={<PictureOutlined />}
                  valueStyle={{ color: "#722ed1" }}
                />
              </Card>
            </Col>
          </Row>

          <Card title="Audit Timeline" style={{ marginTop: 24 }}>
            {processesQuery.isLoading || auditLogsQuery.isLoading ? (
              <div
                style={{
                  minHeight: 200,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Spin tip="Đang tải timeline..." />
              </div>
            ) : (
              <AuditTimeline
                processes={normalizedProcesses}
                logs={attemptLogs}
                blacklist={[]}
                startTime={attempt.startedAt}
                endTime={attempt.endedAt}
              />
            )}
          </Card>
        </div>
      ),
    },
    {
      key: "violations",
      label: `Vi phạm (${attemptViolations.length})`,
      children: violationsQuery.isLoading ? (
        <div
          style={{
            minHeight: 200,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Spin tip="Đang tải danh sách vi phạm..." />
        </div>
      ) : attemptViolations.length ? (
        <Table
          columns={violationColumns}
          dataSource={attemptViolations}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 800 }}
        />
      ) : (
        <Empty description="Chưa ghi nhận vi phạm nào" />
      ),
    },
    {
      key: "processes",
      label: `Tiến trình (${normalizedProcesses.length})`,
      children: (
        <>
          <Space style={{ marginBottom: 16 }} wrap>
            <Select
              allowClear
              placeholder="Trạng thái tiến trình"
              style={{ width: 200 }}
              value={processStatusFilter}
              onChange={handleProcessStatusChange}
              options={[
                { label: "Đang chạy", value: "running" },
                { label: "Đã dừng", value: "stopped" },
              ]}
            />
            <Input.Search
              allowClear
              placeholder="Tìm theo tên tiến trình"
              style={{ width: 260 }}
              value={processSearchValue}
              onChange={(event) => {
                const nextValue = event.target.value;
                setProcessSearchValue(nextValue);
                if (!nextValue.trim()) {
                  setProcessKeyword(undefined);
                }
              }}
              onSearch={(value) => {
                setProcessSearchValue(value);
                handleProcessSearch(value);
              }}
            />
            <Button
              icon={<ReloadOutlined />}
              onClick={() => processesQuery.refetch()}
              loading={processesQuery.isFetching}
            >
              Làm mới
            </Button>
          </Space>
          {processesQuery.isLoading ? (
            <div
              style={{
                minHeight: 200,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Spin tip="Đang tải tiến trình..." />
            </div>
          ) : normalizedProcesses.length ? (
            <Table
              columns={processColumns}
              dataSource={normalizedProcesses}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              scroll={{ x: 800 }}
            />
          ) : (
            <Empty description="Chưa có dữ liệu tiến trình" />
          )}
        </>
      ),
    },
    {
      key: "screenshots",
      label: `Ảnh chụp (${screenshotCount})`,
      children: (
        <>
          <Space style={{ marginBottom: 16 }} wrap>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleRefreshScreenshots}
              loading={screenshotsQuery.isFetching}
            >
              Làm mới
            </Button>
            <Button
              type="primary"
              icon={<CameraOutlined />}
              onClick={handleRequestScreenshot}
              loading={requestingScreenshot}
              disabled={!connection || !isConnected}
            >
              Yêu cầu chụp ảnh từ xa
            </Button>
          </Space>
          {screenshotsQuery.isLoading ? (
            <div
              style={{
                minHeight: 200,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Spin tip="Đang tải ảnh chụp..." />
            </div>
          ) : screenshots.length ? (
            <>
              <Row gutter={[16, 16]}>
                {screenshots.map((shot: ScreenshotInfo) => (
                  <Col xs={24} sm={12} md={8} lg={6} key={shot.id}>
                    <Card
                      hoverable
                      cover={
                        <Image
                          alt={`Screenshot ${shot.id}`}
                          src={
                            shot.imageUrl ||
                            "https://via.placeholder.com/320x200?text=Screenshot"
                          }
                          style={{ height: 200, objectFit: "cover" }}
                        />
                      }
                    >
                      <Card.Meta
                        title={<div style={{ fontSize: 12 }}>#{shot.id}</div>}
                        description={formatDateTime(shot.createdAt)}
                      />
                    </Card>
                  </Col>
                ))}
              </Row>
              {screenshotCount > SCREENSHOT_PAGE_SIZE && (
                <div style={{ marginTop: 16, textAlign: "right" }}>
                  <Pagination
                    current={screenshotPage}
                    total={screenshotCount}
                    pageSize={SCREENSHOT_PAGE_SIZE}
                    showSizeChanger={false}
                    onChange={(page) => setScreenshotPage(page)}
                  />
                </div>
              )}
            </>
          ) : (
            <Empty description="Chưa có ảnh chụp cho thí sinh này" />
          )}
        </>
      ),
    },
    {
      key: "stream",
      label: "Stream màn hình",
      children: <WebRTCStream attemptId={attemptId} />,
    },
  ];

  const statusConfig: Record<
    string,
    { color: string; text: string }
  > = {
    active: { color: "green", text: "Đang thi" },
    started: { color: "green", text: "Đang thi" },
    completed: { color: "blue", text: "Hoàn thành" },
    ended: { color: "blue", text: "Hoàn thành" },
    pending: { color: "orange", text: "Chờ" },
  };
  const statusKey = (attempt.status ?? "").toLowerCase();
  const statusInfo =
    statusConfig[statusKey] ?? { color: "default", text: attempt.status ?? "Không rõ" };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={handleBack}>
            Quay lại
          </Button>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={handleExportReport}
          >
            Xuất báo cáo
          </Button>
        </Space>
      </div>

      <Card
        title={
          <h2 style={{ margin: 0 }}>
            Chi tiết máy tính - {attempt.sbd}
            {attempt.fullName ? ` (${attempt.fullName})` : ""}
          </h2>
        }
        style={{ marginBottom: 24 }}
      >
        <Descriptions bordered column={2}>
          <Descriptions.Item label="ID">{attempt.id}</Descriptions.Item>
          <Descriptions.Item label="Mã sinh viên">{attempt.sbd}</Descriptions.Item>
          <Descriptions.Item label="Họ tên">
            {attempt.fullName ?? "Chưa cập nhật"}
          </Descriptions.Item>
          <Descriptions.Item label="Địa chỉ IP">
            {attempt.ipAddress ?? "-"}
          </Descriptions.Item>
          <Descriptions.Item label="Vị trí">{attempt.location ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="Phòng thi">
            {attempt.roomId ? (
              <a onClick={() => navigate(`/rooms/${attempt.roomId}`)}>
                {attempt.roomAccessCode ?? `#${attempt.roomId}`}
              </a>
            ) : (
              "N/A"
            )}
          </Descriptions.Item>
          <Descriptions.Item label="Cuộc thi">
            {attempt.contestId ? (
              <a onClick={() => navigate(`/contests/${attempt.contestId}`)}>
                Cuộc thi #{attempt.contestId}
              </a>
            ) : (
              "N/A"
            )}
          </Descriptions.Item>
          <Descriptions.Item label="Trạng thái">
            <Tag color={statusInfo.color}>{statusInfo.text}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Vi phạm">
            <Tag color={attemptViolations.length > 0 ? "red" : "green"}>
              {attemptViolations.length}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Bắt đầu">
            {formatDateTime(attempt.startedAt)}
          </Descriptions.Item>
          <Descriptions.Item label="Kết thúc">
            {attempt.endedAt ? formatDateTime(attempt.endedAt) : "Chưa kết thúc"}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card>
        <Tabs items={tabItems} />
      </Card>
    </div>
  );
};

export default AttemptDetail;
