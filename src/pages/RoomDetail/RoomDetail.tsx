/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Card,
  Descriptions,
  Button,
  Table,
  Tag,
  Row,
  Col,
  Statistic,
  Modal,
  message,
  Space,
  Input,
  Skeleton,
  Empty,
  Tabs,
  Form,
  Select,
} from "antd";
import type { TabsProps } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EyeOutlined,
  ReloadOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import * as XLSX from "xlsx";
import { fetchRoomDetail, exportRoomData } from "../../services/roomService";
import { fetchRoomDetailStatistics } from "../../services/statisticsService";
import { deleteAttempt, updateAttemptStatus } from "../../services/attemptService";
import { createViolation } from "../../services/violationService";
import type { AttemptParticipant } from "../../types";

const RoomDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const roomId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [joinCode, setJoinCode] = useState("");
  const [isViolationModalOpen, setViolationModalOpen] = useState(false);
  const [violationTarget, setViolationTarget] = useState<AttemptParticipant | null>(null);
  const [violationForm] = Form.useForm();

  const {
    data: roomDetail,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["room", roomId],
    queryFn: () => fetchRoomDetail(roomId),
    enabled: Number.isFinite(roomId),
  });

  const { data: roomStats, isLoading: isStatsLoading } = useQuery({
    queryKey: ["room", roomId, "stats"],
    queryFn: () => fetchRoomDetailStatistics(roomId),
    enabled: Number.isFinite(roomId),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      attemptId,
      status,
    }: {
      attemptId: number;
      status: string;
    }) => updateAttemptStatus(attemptId, status),
    onSuccess: () => {
      message.success("Cập nhật trạng thái thành công");
      queryClient.invalidateQueries({ queryKey: ["room", roomId] });
    },
    onError: (error: Error) => message.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (attemptId: number) => deleteAttempt(attemptId),
    onSuccess: () => {
      message.success("Đã xóa thí sinh khỏi phòng");
      queryClient.invalidateQueries({ queryKey: ["room", roomId] });
    },
    onError: (error: Error) => message.error(error.message),
  });

  const createViolationMutation = useMutation({
    mutationFn: createViolation,
    onSuccess: () => {
      message.success("Đã tạo vi phạm cho thí sinh");
      setViolationModalOpen(false);
      setViolationTarget(null);
      violationForm.resetFields();
    },
    onError: (error: Error) => message.error(error.message),
  });

  const exportRoomDataMutation = useMutation({
    mutationFn: exportRoomData,
    onSuccess: (data) => {
      try {
        // Tạo dữ liệu bảng: mỗi dòng là 1 vi phạm (hoặc 1 thí sinh nếu không có vi phạm)
        const tableData: Array<Record<string, unknown>> = [];
        
        data.students.forEach((s) => {
          if (s.violations.length > 0) {
            // Nếu có vi phạm, mỗi vi phạm là 1 dòng
            s.violations.forEach((v) => {
              tableData.push({
                "SBD": s.sbd,
                "Họ tên": s.fullName,
                "Địa điểm": s.location,
                "IP": s.ipAddress,
                "Trạng thái": s.status,
                "Bắt đầu": s.startedAt,
                "Kết thúc": s.endedAt,
                "Mức độ vi phạm": v.severity,
                "Mô tả vi phạm": v.note,
                "Trạng thái xử lý": v.handled,
                "Thời gian vi phạm": v.createdAt,
              });
            });
          } else {
            // Nếu không có vi phạm, vẫn có 1 dòng với thông tin thí sinh
            tableData.push({
              "SBD": s.sbd,
              "Họ tên": s.fullName,
              "Địa điểm": s.location,
              "IP": s.ipAddress,
              "Trạng thái": s.status,
              "Bắt đầu": s.startedAt,
              "Kết thúc": s.endedAt,
              "Mức độ vi phạm": "",
              "Mô tả vi phạm": "Không có vi phạm",
              "Trạng thái xử lý": "",
              "Thời gian vi phạm": "",
            });
          }
        });

        // Tạo sheet với header và dữ liệu
        const allData = [
          ["THỐNG KÊ PHÒNG THI"],
          ["Mã phòng", data.room.accessCode],
          ["Cuộc thi", data.room.contestName],
          ["Sức chứa", data.room.capacity],
          ["Thời gian mở đăng ký", data.room.rgStartTime],
          ["Thời gian đóng đăng ký", data.room.rgEndTime],
          [],
          ["TỔNG HỢP"],
          ["Tổng số thí sinh", data.summary.totalStudents],
          ["Tổng số vi phạm", data.summary.totalViolations],
          ["Số thí sinh có vi phạm", data.summary.studentsWithViolations],
          [],
          [], // Dòng trống trước bảng
        ];

        // Tạo workbook với 1 sheet duy nhất
        const wb = XLSX.utils.book_new();
        
        // Tạo sheet với header
        const ws = XLSX.utils.aoa_to_sheet(allData);
        
        // Thêm bảng dữ liệu vào sheet
        if (tableData.length > 0) {
          // Tính toán vị trí bắt đầu của bảng (sau header)
          const startRow = allData.length;
          // Thêm dữ liệu bảng vào sheet
          XLSX.utils.sheet_add_json(ws, tableData, { origin: `A${startRow + 1}`, skipHeader: false });
        }
        
        XLSX.utils.book_append_sheet(wb, ws, "Dữ liệu phòng");

        // Xuất file
        const fileName = `export_phong_${data.room.accessCode}_${new Date().toISOString().split('T')[0]}.xlsx`;
        XLSX.writeFile(wb, fileName);
        message.success("Xuất dữ liệu thành công!");
      } catch (error) {
        console.error("Lỗi khi xuất file:", error);
        message.error("Lỗi khi xuất file Excel");
      }
    },
    onError: (error: Error) => {
      message.error(`Lỗi khi xuất dữ liệu: ${error.message}`);
    },
  });

  const handleExportRoomData = () => {
    if (!roomId) return;
    exportRoomDataMutation.mutate(roomId);
  };

  const participants = roomDetail?.participants ?? [];

  const participantsByStatus = useMemo(() => {
    const groups = {
      all: participants,
      approved: participants.filter((participant) => participant.status?.toLowerCase() === "approved"),
      pending: participants.filter((participant) => participant.status?.toLowerCase() === "pending"),
      rejected: participants.filter((participant) => participant.status?.toLowerCase() === "rejected"),
    };
    return groups;
  }, [participants]);

  const participantStatusCounts = useMemo(
    () => ({
      all: participantsByStatus.all.length,
      approved: participantsByStatus.approved.length,
      pending: participantsByStatus.pending.length,
      rejected: participantsByStatus.rejected.length,
    }),
    [participantsByStatus]
  );

  const renderParticipantTable = (data: AttemptParticipant[]) => (
    <Table
      columns={columns}
      dataSource={data}
      rowKey="attemptId"
      pagination={{ pageSize: 10 }}
      scroll={{ x: 1200 }}
      locale={{ emptyText: "Chưa có thí sinh trong phòng" }}
    />
  );

  const handleStatusChange = (attemptId: number, status: string) => {
    statusMutation.mutate({ attemptId, status });
  };

  const handleDeleteAttempt = (attemptId: number) => {
    Modal.confirm({
      title: "Xác nhận xóa",
      content: "Bạn có chắc chắn muốn xóa thí sinh khỏi phòng thi?",
      okText: "Xóa",
      okType: "danger",
      cancelText: "Hủy",
      onOk: () => deleteMutation.mutate(attemptId),
    });
  };

  const handleGenerateCode = () => {
    const randomCode = Math.floor(100000 + Math.random() * 900000).toString();
    setJoinCode(randomCode);
    message.success("Đã tạo mã tham gia mới");
  };

  const handleOpenViolationModal = (participant: AttemptParticipant) => {
    setViolationTarget(participant);
    setViolationModalOpen(true);
    violationForm.setFieldsValue({
      severity: "medium",
      note: "",
    });
  };

  const handleSubmitViolation = async () => {
    if (!violationTarget) return;
    try {
      const values = await violationForm.validateFields();
      const trimmedNote = (values.note as string)?.trim() ?? "";
      createViolationMutation.mutate({
        attemptId: violationTarget.attemptId,
        severity: values.severity,
        note: trimmedNote,
      });
    } catch {
      // Validation errors handled by Form
    }
  };

  const handleCancelViolationModal = () => {
    setViolationModalOpen(false);
    setViolationTarget(null);
    violationForm.resetFields();
  };

  const formatDate = (value?: string) =>
    value ? new Date(value).toLocaleString("vi-VN") : "-";

  const renderStatusTag = (status?: string) => {
    if (!status) return <Tag color="default">Không xác định</Tag>;
    const config: Record<
      string,
      { color: string; label: string }
    > = {
      approved: { color: "green", label: "Đã duyệt" },
      rejected: { color: "red", label: "Từ chối" },
      pending: { color: "orange", label: "Chờ duyệt" },
      started: { color: "processing", label: "Đang thi" },
      ended: { color: "blue", label: "Đã kết thúc" },
    };
    const entry = config[status.toLowerCase()];
    return <Tag color={entry?.color ?? "default"}>{entry?.label ?? status}</Tag>;
  };

  const columns: ColumnsType<AttemptParticipant> = [
    {
      title: "Attempt ID",
      dataIndex: "attemptId",
      key: "attemptId",
      width: 90,
    },
    {
      title: "Mã SV",
      dataIndex: "sbd",
      key: "sbd",
      width: 120,
    },
    {
      title: "Họ tên",
      dataIndex: "fullName",
      key: "fullName",
      ellipsis: true,
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 140,
      render: (value?: string) => renderStatusTag(value),
    },
    {
      title: "Bắt đầu",
      dataIndex: "startedAt",
      key: "startedAt",
      width: 180,
      render: formatDate,
    },
    {
      title: "Kết thúc",
      dataIndex: "endedAt",
      key: "endedAt",
      width: 180,
      render: formatDate,
    },
    {
      title: "Thao tác",
      key: "action",
      width: 420,
      fixed: "right",
      render: (_, record) => (
        <Space size="small">
          {record.status?.toLowerCase() !== "approved" && (
            <Button
              type="primary"
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleStatusChange(record.attemptId, "approved")}
              loading={statusMutation.isPending}
            >
              Duyệt
            </Button>
          )}
          {record.status?.toLowerCase() !== "rejected" && (
            <Button
              size="small"
              icon={<CloseOutlined />}
              danger
              onClick={() => handleStatusChange(record.attemptId, "rejected")}
              loading={statusMutation.isPending}
            >
              Từ chối
            </Button>
          )}
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/attempts/${record.attemptId}`)}
          >
            Chi tiết
          </Button>
          <Button
            size="small"
            icon={<WarningOutlined />}
            onClick={() => handleOpenViolationModal(record)}
          >
            Tạo vi phạm
          </Button>
          <Button
            size="small"
            icon={<DeleteOutlined />}
            danger
            onClick={() => handleDeleteAttempt(record.attemptId)}
            loading={
              deleteMutation.isPending &&
              deleteMutation.variables === record.attemptId
            }
          >
            Xóa
          </Button>
        </Space>
      ),
    },
  ];

  const stats = useMemo(() => {
    if (!roomStats) {
      return [
        { title: "Đã chấp nhận", value: 0, color: "#52c41a" },
        { title: "Đã từ chối", value: 0, color: "#ff4d4f" },
        { title: "Tổng tham gia", value: 0, color: "#1890ff" },
      ];
    }
    return [
      { title: "Đã chấp nhận", value: roomStats.acceptedQty, color: "#52c41a" },
      { title: "Đã từ chối", value: roomStats.rejectedQty, color: "#ff4d4f" },
      { title: "Tổng tham gia", value: roomStats.joinedQty, color: "#1890ff" },
    ];
  }, [roomStats]);

  if (isLoading) {
    return (
      <div style={{ padding: 24 }}>
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  if (isError || !roomDetail) {
    return (
      <div>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/rooms")}
          style={{ marginBottom: 16 }}
        >
          Quay lại danh sách phòng
        </Button>
        <Empty description="Không tìm thấy phòng thi" />
      </div>
    );
  }

  return (
    <div>
      <div
        style={{
          marginBottom: 24,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() =>
            navigate(`/contests/${roomDetail.contest?.id ?? roomDetail.contestId}`)
          }
        >
          Quay lại cuộc thi
        </Button>
        <Space.Compact style={{ width: 320 }}>
          <Input
            placeholder="Mã tham gia (6 chữ số)"
            value={joinCode}
            readOnly
            style={{
              textAlign: "center",
              fontWeight: "bold",
              fontSize: 16,
            }}
          />
          <Button type="primary" onClick={handleGenerateCode}>
            Tạo mã
          </Button>
        </Space.Compact>
      </div>

      <Card
        title={<h2 style={{ margin: 0 }}>Phòng thi: {roomDetail.accessCode}</h2>}
        extra={
          <Space>
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              onClick={handleExportRoomData}
              loading={exportRoomDataMutation.isPending}
            >
              Xuất dữ liệu phòng
            </Button>
            <Button icon={<ReloadOutlined />} onClick={() => refetch()}>
              Làm mới
            </Button>
          </Space>
        }
        style={{ marginBottom: 24 }}
      >
        <Descriptions bordered column={2}>
          <Descriptions.Item label="ID">{roomDetail.id}</Descriptions.Item>
          <Descriptions.Item label="Mã phòng">
            <Tag color="blue">{roomDetail.accessCode}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Cuộc thi" span={2}>
            <a
              onClick={() =>
                navigate(`/contests/${roomDetail.contest?.id ?? roomDetail.contestId}`)
              }
            >
              {roomDetail.contest?.name || `Contest #${roomDetail.contestId}`}
            </a>
          </Descriptions.Item>
          <Descriptions.Item label="Sức chứa">
            {roomDetail.capacity ?? "Không xác định"}
          </Descriptions.Item>
          <Descriptions.Item label="Ngày mở đăng ký">
            {formatDate(roomDetail.rgStartTime)}
          </Descriptions.Item>
          <Descriptions.Item label="Đóng đăng ký">
            {formatDate(roomDetail.rgEndTime)}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {stats.map((stat) => (
          <Col xs={24} sm={8} key={stat.title}>
            <Card loading={isStatsLoading}>
              <Statistic
                title={stat.title}
                value={stat.value}
                valueStyle={{ color: stat.color }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Card title="Danh sách thí sinh đang giám sát">
        <Tabs
          items={[
            {
              key: "all",
              label: `Tất cả (${participantStatusCounts.all})`,
              children: renderParticipantTable(participantsByStatus.all),
            },
            {
              key: "approved",
              label: `Đã duyệt (${participantStatusCounts.approved})`,
              children: renderParticipantTable(participantsByStatus.approved),
            },
            {
              key: "pending",
              label: `Chờ duyệt (${participantStatusCounts.pending})`,
              children: renderParticipantTable(participantsByStatus.pending),
            },
            {
              key: "rejected",
              label: `Từ chối (${participantStatusCounts.rejected})`,
              children: renderParticipantTable(participantsByStatus.rejected),
            },
          ] satisfies TabsProps["items"]}
        />
      </Card>
      <Modal
        title={
          violationTarget
            ? `Tạo vi phạm - ${violationTarget.fullName ?? `SBD ${violationTarget.sbd}`}`
            : "Tạo vi phạm"
        }
        open={isViolationModalOpen}
        onOk={handleSubmitViolation}
        onCancel={handleCancelViolationModal}
        okText="Tạo vi phạm"
        cancelText="Hủy"
        confirmLoading={createViolationMutation.isPending}
      >
        <Form form={violationForm} layout="vertical">
          <Form.Item
            label="Mức độ"
            name="severity"
            rules={[{ required: true, message: "Vui lòng chọn mức độ vi phạm" }]}
          >
            <Select
              options={[
                { label: "Thấp", value: "low" },
                { label: "Trung bình", value: "medium" },
                { label: "Cao", value: "high" },
              ]}
            />
          </Form.Item>
          <Form.Item
            label="Mô tả"
            name="note"
            rules={[{ required: true, message: "Vui lòng nhập mô tả vi phạm" }]}
          >
            <Input.TextArea rows={5} placeholder="Mô tả chi tiết vi phạm" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default RoomDetail;
