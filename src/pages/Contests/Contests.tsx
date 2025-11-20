import React, { useMemo, useState } from "react";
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
  DatePicker,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  createContest,
  deleteContest,
  fetchContests,
  updateContest,
  type ContestPayload,
} from "../../services/contestService";
import type { Contest } from "../../types";

const { RangePicker } = DatePicker;
const { TextArea } = Input;

type ContestFormValues = {
  name: string;
  description?: string;
  time: [dayjs.Dayjs, dayjs.Dayjs];
};

const Contests: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingContest, setEditingContest] = useState<Contest | null>(null);
  const [form] = Form.useForm<ContestFormValues>();

  const { data: contests, isLoading } = useQuery({
    queryKey: ["contests"],
    queryFn: fetchContests,
  });

  const createMutation = useMutation({
    mutationFn: createContest,
    onSuccess: () => {
      message.success("Tạo cuộc thi thành công");
      queryClient.invalidateQueries({ queryKey: ["contests"] });
      closeModal();
    },
    onError: (error: Error) => {
      message.error(error.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: ContestPayload }) =>
      updateContest(id, payload),
    onSuccess: () => {
      message.success("Cập nhật cuộc thi thành công");
      queryClient.invalidateQueries({ queryKey: ["contests"] });
      closeModal();
    },
    onError: (error: Error) => {
      message.error(error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteContest(id),
    onSuccess: () => {
      message.success("Xóa cuộc thi thành công");
      queryClient.invalidateQueries({ queryKey: ["contests"] });
    },
    onError: (error: Error) => {
      message.error(error.message);
    },
  });

  const columns: ColumnsType<Contest> = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 60,
    },
    {
      title: "Tên cuộc thi",
      dataIndex: "name",
      key: "name",
      ellipsis: true,
    },
    {
      title: "Mô tả",
      dataIndex: "description",
      key: "description",
      ellipsis: true,
    },
    {
      title: "Thời gian bắt đầu",
      dataIndex: "startTime",
      key: "startTime",
      width: 180,
      render: (date?: string) =>
        date ? new Date(date).toLocaleString("vi-VN") : "Chưa cập nhật",
    },
    {
      title: "Thời gian kết thúc",
      dataIndex: "endTime",
      key: "endTime",
      width: 180,
      render: (date?: string) =>
        date ? new Date(date).toLocaleString("vi-VN") : "Chưa cập nhật",
    },
    {
      title: "Trạng thái",
      key: "status",
      width: 140,
      render: (_, record) => {
        const now = Date.now();
        const start = record.startTime
          ? new Date(record.startTime).getTime()
          : 0;
        const end = record.endTime ? new Date(record.endTime).getTime() : 0;

        if (!start || !end) {
          return <Tag color="default">Chưa có lịch</Tag>;
        }

        if (now < start) {
          return <Tag color="blue">Sắp diễn ra</Tag>;
        }
        if (now > end) {
          return <Tag color="default">Đã kết thúc</Tag>;
        }
        return <Tag color="green">Đang diễn ra</Tag>;
      },
    },
    {
      title: "Thao tác",
      key: "action",
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/contests/${record.id}`)}
          >
            Xem
          </Button>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            Sửa
          </Button>
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            loading={deleteMutation.isPending && deleteMutation.variables === record.id}
            onClick={() => handleDelete(record.id)}
          >
            Xóa
          </Button>
        </Space>
      ),
    },
  ];

  const openModal = () => {
    setIsModalVisible(true);
  };

  const closeModal = () => {
    setIsModalVisible(false);
    setEditingContest(null);
    form.resetFields();
  };

  const handleAdd = () => {
    setEditingContest(null);
    form.resetFields();
    openModal();
  };

  const handleEdit = (contest: Contest) => {
    setEditingContest(contest);
    form.setFieldsValue({
      name: contest.name,
      description: contest.description,
      time: [
        contest.startTime ? dayjs(contest.startTime) : dayjs(),
        contest.endTime ? dayjs(contest.endTime) : dayjs(),
      ],
    });
    openModal();
  };

  const handleDelete = (id: number) => {
    Modal.confirm({
      title: "Xác nhận xóa",
      content: "Bạn có chắc chắn muốn xóa cuộc thi này?",
      okText: "Xóa",
      okType: "danger",
      cancelText: "Hủy",
      onOk: () => deleteMutation.mutate(id),
    });
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload: ContestPayload = {
        name: values.name,
        description: values.description,
        startTime: values.time?.[0]?.toISOString(),
        endTime: values.time?.[1]?.toISOString(),
      };

      if (editingContest) {
        updateMutation.mutate({ id: editingContest.id, payload });
      } else {
        createMutation.mutate(payload);
      }
    } catch {
      // validation errors already displayed
    }
  };

  const modalSubmitting =
    createMutation.isPending || updateMutation.isPending;

  const dataSource = useMemo(() => contests ?? [], [contests]);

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
        <h1>Quản lý Cuộc thi</h1>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          Tạo cuộc thi mới
        </Button>
      </div>

      <Table
        loading={isLoading}
        columns={columns}
        dataSource={dataSource}
        rowKey="id"
        pagination={{ pageSize: 10 }}
        scroll={{ x: 1200 }}
      />

      <Modal
        title={editingContest ? "Chỉnh sửa cuộc thi" : "Tạo cuộc thi mới"}
        open={isModalVisible}
        onOk={handleSubmit}
        okButtonProps={{ loading: modalSubmitting }}
        onCancel={closeModal}
        width={600}
        okText={editingContest ? "Cập nhật" : "Tạo"}
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 20 }}>
          <Form.Item
            name="name"
            label="Tên cuộc thi"
            rules={[{ required: true, message: "Vui lòng nhập tên cuộc thi" }]}
          >
            <Input placeholder="Nhập tên cuộc thi" />
          </Form.Item>

          <Form.Item
            name="description"
            label="Mô tả"
            rules={[{ required: true, message: "Vui lòng nhập mô tả" }]}
          >
            <TextArea rows={4} placeholder="Nhập mô tả cuộc thi" />
          </Form.Item>

          <Form.Item
            name="time"
            label="Thời gian"
            rules={[{ required: true, message: "Vui lòng chọn thời gian" }]}
          >
            <RangePicker
              showTime
              format="DD/MM/YYYY HH:mm"
              style={{ width: "100%" }}
              placeholder={["Thời gian bắt đầu", "Thời gian kết thúc"]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Contests;
