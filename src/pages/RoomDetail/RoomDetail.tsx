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
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  DeleteOutlined,
  EyeOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { fetchRoomDetail } from "../../services/roomService";
import { fetchRoomDetailStatistics } from "../../services/statisticsService";
import { deleteAttempt, updateAttemptStatus } from "../../services/attemptService";
import type { AttemptParticipant } from "../../types";

const RoomDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const roomId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [joinCode, setJoinCode] = useState("");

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

  const participants = roomDetail?.participants ?? [];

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
      width: 320,
      fixed: "right",
      render: (_, record) => (
        <Space size="small">
          <Button
            type="primary"
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={() => handleStatusChange(record.attemptId, "approved")}
            loading={statusMutation.isPending}
          >
            Duyệt
          </Button>
          <Button
            size="small"
            icon={<CloseOutlined />}
            danger
            onClick={() => handleStatusChange(record.attemptId, "rejected")}
            loading={statusMutation.isPending}
          >
            Từ chối
          </Button>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/attempts/${record.attemptId}`)}
          >
            Chi tiết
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
          <Button icon={<ReloadOutlined />} onClick={() => refetch()}>
            Làm mới
          </Button>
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
        <Table
          columns={columns}
          dataSource={participants}
          rowKey="attemptId"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1200 }}
          locale={{ emptyText: "Chưa có thí sinh trong phòng" }}
        />
      </Card>
    </div>
  );
};

export default RoomDetail;
