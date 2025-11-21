import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Table,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  InputNumber,
  DatePicker,
  message,
  Card,
  Select,
  Alert,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  PlusOutlined,
  EyeOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import {
  createRoom,
  type RoomPayload,
  searchRooms,
} from "../../services/roomService";
import type { PaginatedResult, Room } from "../../types";

const { RangePicker } = DatePicker;

const generateAccessCode = () =>
  `RM${Math.random().toString(36).substring(2, 6).toUpperCase()}${Date.now()
    .toString(36)
    .substring(4)
    .toUpperCase()}`;

const Rooms: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [form] = Form.useForm();
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [contestIdFilter, setContestIdFilter] = useState<number | undefined>();
  const [accessCodeValue, setAccessCodeValue] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const {
    data: rooms,
    isLoading,
    refetch,
  } = useQuery<PaginatedResult<Room>>({
    queryKey: ["rooms", { page, statusFilter, contestIdFilter, accessCode }],
    queryFn: () =>
      searchRooms({
        page,
        pageSize: PAGE_SIZE,
        status: statusFilter,
        contestId: contestIdFilter,
        accessCode: accessCode || undefined,
      }),
    placeholderData: (previousData) => previousData,
  });

  const createRoomMutation = useMutation({
    mutationFn: (payload: RoomPayload) => createRoom(payload),
    onSuccess: () => {
      message.success("Tạo phòng thi thành công");
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      setIsModalVisible(false);
      form.resetFields();
    },
    onError: (error: Error) => {
      message.error(error.message);
    },
  });

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const [rgStart, rgEnd] = values.registrationRange || [];
      if (!rgStart || !rgEnd) {
        message.error("Vui lòng chọn thời gian đăng ký");
        return;
      }
      const accessCode = generateAccessCode();
      createRoomMutation.mutate({
        contestId: Number(values.contestId),
        accessCode,
        rgStartTime: rgStart.toISOString(),
        rgEndTime: rgEnd.toISOString(),
        capacity: values.capacity,
      });
    } catch {
      // validation handled by form
    }
  };

  const columns: ColumnsType<Room> = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 60,
    },
    {
      title: "Mã phòng",
      dataIndex: "accessCode",
      key: "accessCode",
      width: 140,
      render: (code?: string) =>
        code ? <Tag color="blue">{code}</Tag> : <Tag>Chưa đặt</Tag>,
    },
    {
      title: "Cuộc thi",
      dataIndex: "contestName",
      key: "contestName",
      width: 220,
      ellipsis: true,
      render: (name: string | undefined, record) =>
        name || `Contest #${record.contestId}`,
    },
    {
      title: "Sức chứa",
      dataIndex: "capacity",
      key: "capacity",
      width: 120,
      render: (capacity?: number) => capacity ?? "-",
    },
    {
      title: "Mở đăng ký",
      dataIndex: "rgStartTime",
      key: "rgStartTime",
      width: 200,
      render: (value?: string) =>
        value ? new Date(value).toLocaleString("vi-VN") : "-",
    },
    {
      title: "Đóng đăng ký",
      dataIndex: "rgEndTime",
      key: "rgEndTime",
      width: 200,
      render: (value?: string) =>
        value ? new Date(value).toLocaleString("vi-VN") : "-",
    },
    {
      title: "Thao tác",
      key: "action",
      width: 150,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/rooms/${record.id}`)}
          >
            Chi tiết
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div
        style={{
          marginBottom: 16,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <h1>Quản lý Phòng thi</h1>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => refetch()}>
            Làm mới
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setIsModalVisible(true)}
          >
            Tạo phòng thi mới
          </Button>
        </Space>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <InputNumber
            placeholder="Contest ID"
            value={contestIdFilter}
            onChange={(value) => {
              setContestIdFilter(value ?? undefined);
              setPage(1);
            }}
          />
          <Select
            allowClear
            placeholder="Trạng thái phòng"
            style={{ width: 200 }}
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
              setPage(1);
            }}
            options={[
              { label: "Mở đăng ký", value: "open" },
              { label: "Sắp mở", value: "upcoming" },
              { label: "Đã đóng", value: "closed" },
            ]}
          />
          <Input.Search
            allowClear
            placeholder="Mã phòng"
            style={{ width: 200 }}
            value={accessCodeValue}
            onChange={(event) => {
              const value = event.target.value;
              setAccessCodeValue(value);
              if (!value) {
                setAccessCode("");
                setPage(1);
              }
            }}
            onSearch={(value) => {
              setAccessCode(value.trim());
              setAccessCodeValue(value);
              setPage(1);
            }}
          />
        </Space>
      </Card>

      <Table
        loading={isLoading}
        columns={columns}
        dataSource={rooms?.data ?? []}
        rowKey="id"
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: rooms?.total ?? 0,
          onChange: (nextPage) => setPage(nextPage),
          showSizeChanger: false,
        }}
        scroll={{ x: 1000 }}
        locale={{ emptyText: "Chưa có phòng thi" }}
      />

      <Modal
        title="Tạo phòng thi mới"
        open={isModalVisible}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
        }}
        onOk={handleSubmit}
        okButtonProps={{ loading: createRoomMutation.isPending }}
        cancelButtonProps={{ disabled: createRoomMutation.isPending }}
        width={520}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            label="Cuộc thi (Contest ID)"
            name="contestId"
            rules={[{ required: true, message: "Vui lòng nhập Contest ID" }]}
          >
            <InputNumber
              style={{ width: "100%" }}
              min={1}
              placeholder="Nhập Contest ID"
            />
          </Form.Item>
          <Alert
            type="info"
            showIcon
            message="Mã phòng sẽ được hệ thống tự tạo sau khi lưu."
            style={{ marginBottom: 16 }}
          />
          <Form.Item
            label="Khoảng thời gian mở đăng ký"
            name="registrationRange"
            rules={[{ required: true, message: "Vui lòng chọn thời gian" }]}
          >
            <RangePicker
              showTime
              style={{ width: "100%" }}
              format="DD/MM/YYYY HH:mm"
              placeholder={["Bắt đầu", "Kết thúc"]}
            />
          </Form.Item>
          <Form.Item
            label="Sức chứa"
            name="capacity"
            rules={[{ required: true, message: "Vui lòng nhập sức chứa" }]}
          >
            <InputNumber
              min={1}
              max={1000}
              style={{ width: "100%" }}
              placeholder="VD: 30"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Rooms;
