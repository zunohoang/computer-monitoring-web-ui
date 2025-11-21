import React, { useState } from "react";
import { Table, Button, Card, Tag, Modal, Input, Select, Form, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { SendOutlined, EyeOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sendMessageToRoom, sendMessageToAttempt, getMessages } from "../../services/messageService";
import { fetchRooms } from "../../services/roomService";
import { fetchContests } from "../../services/contestService";
import { searchAttempts } from "../../services/attemptService";
import type { Message, Room, Contest, Attempt } from "../../types";

const { TextArea } = Input;

const Messages: React.FC = () => {
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const [sendModalVisible, setSendModalVisible] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);

  // Fetch rooms and contests for dropdowns
  const roomsQuery = useQuery({
    queryKey: ["rooms"],
    queryFn: fetchRooms,
  });

  const contestsQuery = useQuery({
    queryKey: ["contests"],
    queryFn: fetchContests,
  });

  // Mutation for sending message
  const sendMessageMutation = useMutation({
    mutationFn: async (values: {
      title: string;
      content: string;
      type: "info" | "warning" | "error";
      roomId?: number;
      attemptId?: number;
    }) => {
      if (values.roomId) {
        return sendMessageToRoom(values.roomId, values);
      } else if (values.attemptId) {
        return sendMessageToAttempt(values.attemptId, values);
      }
      throw new Error("Phải chọn room hoặc attempt");
    },
    onSuccess: (data: any) => {
      message.success(
        `Đã gửi tin nhắn thành công! ${data.sentCount ? `(${data.sentCount} attempts)` : ""}`
      );
      form.resetFields();
      setSendModalVisible(false);
      queryClient.invalidateQueries({ queryKey: ["messages"] });
    },
    onError: (error: Error) => {
      message.error(`Lỗi khi gửi tin nhắn: ${error.message}`);
    },
  });

  const handleSend = async () => {
    try {
      const values = await form.validateFields();
      await sendMessageMutation.mutateAsync(values);
    } catch (error) {
      console.error("Validation error:", error);
    }
  };

  const handleView = (msg: Message) => {
    setSelectedMessage(msg);
    Modal.info({
      title: msg.title,
      width: 600,
      content: (
        <div>
          <p>
            <strong>Loại:</strong>{" "}
            {msg.type === "info"
              ? "Thông tin"
              : msg.type === "warning"
              ? "Cảnh báo"
              : "Lỗi"}
          </p>
          <p>
            <strong>Nội dung:</strong>
          </p>
          <p>{msg.content}</p>
          <p>
            <strong>Phòng:</strong> {msg.roomId ? `Room #${msg.roomId}` : "Tất cả"}
          </p>
          <p>
            <strong>Thời gian:</strong>{" "}
            {new Date(msg.createdAt).toLocaleString("vi-VN")}
          </p>
        </div>
      ),
    });
  };

  // Fetch messages from API
  const messagesQuery = useQuery({
    queryKey: ["messages"],
    queryFn: () => getMessages({ page: 1, pageSize: 50 }),
  });

  const messages = messagesQuery.data?.data ?? [];
  const messagesTotal = messagesQuery.data?.total ?? 0;

  const columns: ColumnsType<Message> = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 60,
    },
    {
      title: "Tiêu đề",
      dataIndex: "title",
      key: "title",
      width: 200,
      ellipsis: true,
    },
    {
      title: "Nội dung",
      dataIndex: "content",
      key: "content",
      width: 250,
      ellipsis: true,
    },
    {
      title: "Loại",
      dataIndex: "type",
      key: "type",
      width: 120,
      render: (type: string) => {
        const config = {
          info: { color: "blue", text: "Thông tin" },
          warning: { color: "orange", text: "Cảnh báo" },
          error: { color: "red", text: "Lỗi" },
        };
        const { color, text } = config[type as keyof typeof config] || {
          color: "default",
          text: type,
        };
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: "Phòng",
      dataIndex: "roomId",
      key: "room",
      width: 100,
      render: (roomId?: number) => (roomId ? `Room #${roomId}` : "N/A"),
    },
    {
      title: "Người gửi",
      dataIndex: "senderName",
      key: "senderName",
      width: 150,
      render: (senderName?: string) => senderName || "N/A",
    },
    {
      title: "Thời gian",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 180,
      render: (date: string) => new Date(date).toLocaleString("vi-VN"),
    },
    {
      title: "Thao tác",
      key: "action",
      width: 100,
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => handleView(record)}
        >
          Xem
        </Button>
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
        <h1>Quản lý Tin nhắn</h1>
        <Button
          type="primary"
          icon={<SendOutlined />}
          onClick={() => setSendModalVisible(true)}
        >
          Gửi tin nhắn mới
        </Button>
      </div>

      <Card>
        <Table
          columns={columns}
          dataSource={messages}
          rowKey="id"
          loading={messagesQuery.isLoading}
          pagination={{
            pageSize: 10,
            total: messagesTotal,
            showTotal: (total) => `Tổng ${total} tin nhắn`,
          }}
          scroll={{ x: 1200 }}
          locale={{ emptyText: "Chưa có tin nhắn nào" }}
        />
      </Card>

      <Modal
        title="Gửi tin nhắn mới"
        open={sendModalVisible}
        onCancel={() => {
          setSendModalVisible(false);
          form.resetFields();
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setSendModalVisible(false);
              form.resetFields();
            }}
          >
            Hủy
          </Button>,
          <Button
            key="send"
            type="primary"
            icon={<SendOutlined />}
            loading={sendMessageMutation.isPending}
            onClick={handleSend}
          >
            Gửi
          </Button>,
        ]}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          style={{ marginTop: 20 }}
          initialValues={{
            type: "info",
          }}
        >
          <Form.Item
            name="title"
            label="Tiêu đề"
            rules={[{ required: true, message: "Vui lòng nhập tiêu đề" }]}
          >
            <Input placeholder="Nhập tiêu đề tin nhắn" />
          </Form.Item>
          <Form.Item
            name="type"
            label="Loại"
            rules={[{ required: true, message: "Vui lòng chọn loại tin nhắn" }]}
          >
            <Select placeholder="Chọn loại tin nhắn">
              <Select.Option value="info">Thông tin</Select.Option>
              <Select.Option value="warning">Cảnh báo</Select.Option>
              <Select.Option value="error">Lỗi</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="roomId"
            label="Phòng thi"
            rules={[{ required: true, message: "Vui lòng chọn phòng thi" }]}
          >
            <Select
              placeholder="Chọn phòng thi"
              loading={roomsQuery.isLoading}
              showSearch
              filterOption={(input, option) =>
                (option?.children as string)
                  ?.toLowerCase()
                  .includes(input.toLowerCase())
              }
            >
              {roomsQuery.data?.map((room: Room) => (
                <Select.Option key={room.id} value={room.id}>
                  {room.accessCode || `Room #${room.id}`}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="content"
            label="Nội dung"
            rules={[{ required: true, message: "Vui lòng nhập nội dung" }]}
          >
            <TextArea
              rows={4}
              placeholder="Nhập nội dung tin nhắn"
              showCount
              maxLength={500}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Messages;
