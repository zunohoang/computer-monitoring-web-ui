import React from "react";
import {
  Table,
  Button,
  Space,
  Tag,
  Modal,
  message,
  Card,
  Row,
  Col,
  Statistic,
  Select,
  Spin,
  Empty,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CheckOutlined,
  CloseOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchContests } from "../../services/contestService";
import { fetchRoomsByContestId } from "../../services/roomService";
import { fetchAttemptsByRoom, updateAttemptStatus } from "../../services/attemptService";
import type { Attempt } from "../../types";

const Approvals: React.FC = () => {
  const queryClient = useQueryClient();
  const { data: contests } = useQuery({
    queryKey: ["contests"],
    queryFn: fetchContests,
  });
  const [selectedContest, setSelectedContest] = React.useState<number | null>(
    null
  );
  const [selectedRoom, setSelectedRoom] = React.useState<number | null>(null);
  const [filterStatus, setFilterStatus] = React.useState<string>("all");

  React.useEffect(() => {
    if (!contests || !contests.length) return;
    if (!selectedContest) {
      setSelectedContest(contests[0].id);
    }
  }, [contests, selectedContest]);

  const roomsQuery = useQuery({
    queryKey: ["rooms", "contest", selectedContest],
    queryFn: () => fetchRoomsByContestId(selectedContest!),
    enabled: Boolean(selectedContest),
  });

  React.useEffect(() => {
    if (!roomsQuery.data?.length) {
      setSelectedRoom(null);
      return;
    }
    if (!selectedRoom) {
      setSelectedRoom(roomsQuery.data[0].id);
    }
  }, [roomsQuery.data, selectedRoom]);

  const attemptsQuery = useQuery({
    queryKey: ["attempts", "room", selectedRoom],
    queryFn: () => fetchAttemptsByRoom(selectedRoom!),
    enabled: Boolean(selectedRoom),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      updateAttemptStatus(id, status),
    onSuccess: () => {
      message.success("Cập nhật trạng thái thành công");
      queryClient.invalidateQueries({ queryKey: ["attempts", "room"] });
    },
    onError: (error: Error) => {
      message.error(error.message);
    },
  });

  const handleChangeStatus = (record: Attempt, status: string) => {
    Modal.confirm({
      title: status === "approved" ? "Xác nhận duyệt" : "Xác nhận từ chối",
      content: `Bạn có chắc chắn muốn ${
        status === "approved" ? "duyệt" : "từ chối"
      } thí sinh ${record.fullName ?? record.sbd}?`,
      okText: status === "approved" ? "Duyệt" : "Từ chối",
      okType: status === "approved" ? "primary" : "danger",
      cancelText: "Hủy",
      onOk: () => statusMutation.mutate({ id: record.id, status }),
    });
  };

  const columns: ColumnsType<Attempt> = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 60,
    },
    {
      title: "Mã SV",
      dataIndex: "sbd",
      key: "sbd",
      width: 100,
    },
    {
      title: "Họ tên",
      dataIndex: "fullName",
      key: "fullName",
      width: 200,
      ellipsis: true,
      render: (value?: string) => value || "N/A",
    },
    {
      title: "Phòng thi",
      dataIndex: "roomAccessCode",
      key: "room",
      width: 140,
      render: (value?: string) => value || "-",
    },
    {
      title: "Vị trí",
      dataIndex: "location",
      key: "location",
      width: 120,
      render: (value?: string) => value || "-",
    },
    {
      title: "Thời gian đăng ký",
      dataIndex: "rsCt",
      key: "rsCt",
      width: 160,
      render: (date?: string) =>
        date ? new Date(date).toLocaleString("vi-VN") : "-",
    },
    {
      title: "Trạng thái duyệt",
      dataIndex: "approvalStatus",
      key: "approvalStatus",
      width: 160,
      render: (status?: string) => {
        const config = {
          pending: {
            color: "orange",
            text: "Chờ duyệt",
            icon: <ClockCircleOutlined />,
          },
          approved: {
            color: "green",
            text: "Đã duyệt",
            icon: <CheckOutlined />,
          },
          rejected: {
            color: "red",
            text: "Từ chối",
            icon: <CloseOutlined />,
          },
        };
        const { color, text, icon } = config[status as keyof typeof config] ?? {
          color: "default",
          text: "Không xác định",
        };
        return (
          <Tag color={color} icon={icon}>
            {text}
          </Tag>
        );
      },
    },
    {
      title: "Thao tác",
      key: "action",
      width: 220,
      fixed: "right",
      render: (_, record) => (
        <Space size="small">
          {record.approvalStatus === "pending" ? (
            <>
              <Button
                type="primary"
                size="small"
                icon={<CheckOutlined />}
                loading={statusMutation.isPending}
                onClick={() => handleChangeStatus(record, "approved")}
              >
                Duyệt
              </Button>
              <Button
                danger
                size="small"
                icon={<CloseOutlined />}
                loading={statusMutation.isPending}
                onClick={() => handleChangeStatus(record, "rejected")}
              >
                Từ chối
              </Button>
            </>
          ) : (
            <Tag>
              {record.approvalStatus === "approved"
                ? "Đã duyệt"
                : "Đã từ chối"}
            </Tag>
          )}
        </Space>
      ),
    },
  ];

  const attempts = React.useMemo(() => {
    if (!attemptsQuery.data) return [];
    if (filterStatus === "all") return attemptsQuery.data;
    return attemptsQuery.data.filter(
      (attempt) => attempt.approvalStatus === filterStatus
    );
  }, [attemptsQuery.data, filterStatus]);

  const pendingCount =
    attemptsQuery.data?.filter((a) => a.approvalStatus === "pending").length ??
    0;
  const approvedCount =
    attemptsQuery.data?.filter((a) => a.approvalStatus === "approved").length ??
    0;
  const rejectedCount =
    attemptsQuery.data?.filter((a) => a.approvalStatus === "rejected").length ??
    0;

  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Duyệt Thí sinh</h1>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} md={8}>
          <Card>
            <div style={{ marginBottom: 8, color: "#888" }}>Chọn cuộc thi</div>
            <Select
              style={{ width: "100%" }}
              placeholder="Chọn cuộc thi"
              value={selectedContest ?? undefined}
              onChange={(value) => {
                setSelectedContest(value);
                setSelectedRoom(null);
              }}
              options={contests?.map((contest) => ({
                label: contest.name,
                value: contest.id,
              }))}
            />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card>
            <div style={{ marginBottom: 8, color: "#888" }}>Chọn phòng thi</div>
            <Select
              style={{ width: "100%" }}
              placeholder="Chọn phòng thi"
              loading={roomsQuery.isLoading}
              value={selectedRoom ?? undefined}
              onChange={setSelectedRoom}
              options={roomsQuery.data?.map((room) => ({
                label: `${room.accessCode || "Room"} (Sức chứa ${
                  room.capacity ?? "-"
                })`,
                value: room.id,
              }))}
            />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card>
            <Statistic
              title="Thông tin"
              value={
                selectedRoom ? "Đang xem danh sách phòng đã chọn" : "Chưa chọn phòng"
              }
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Chờ duyệt"
              value={pendingCount}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: "#faad14" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Đã duyệt"
              value={approvedCount}
              prefix={<CheckOutlined />}
              valueStyle={{ color: "#52c41a" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Đã từ chối"
              value={rejectedCount}
              prefix={<CloseOutlined />}
              valueStyle={{ color: "#ff4d4f" }}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <div style={{ marginBottom: 16 }}>
          <Space>
            <span>Lọc theo trạng thái:</span>
            <Select
              value={filterStatus}
              style={{ width: 200 }}
              onChange={setFilterStatus}
              options={[
                { value: "all", label: "Tất cả" },
                { value: "pending", label: "Chờ duyệt" },
                { value: "approved", label: "Đã duyệt" },
                { value: "rejected", label: "Đã từ chối" },
              ]}
            />
          </Space>
        </div>

        {attemptsQuery.isLoading ? (
          <div
            style={{
              minHeight: 160,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Spin tip="Đang tải danh sách thí sinh..." />
          </div>
        ) : attempts.length ? (
          <Table
            columns={columns}
            dataSource={attempts}
            rowKey="id"
            pagination={{ pageSize: 10 }}
            scroll={{ x: 1200 }}
          />
        ) : (
          <Empty description="Chưa có thí sinh trong phòng thi" />
        )}
      </Card>
    </div>
  );
};

export default Approvals;
