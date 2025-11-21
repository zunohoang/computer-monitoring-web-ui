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
  DatePicker,
  message,
  Card,
  Select,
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
  updateContest,
  type ContestPayload,
  searchContests,
} from "../../services/contestService";
import type { Contest, PaginatedResult } from "../../types";

const { RangePicker } = DatePicker;
const { TextArea } = Input;

type ContestFormValues = {
  name: string;
  description?: string;
  time: [dayjs.Dayjs, dayjs.Dayjs];
};

const mapSortOption = (value: string) => {
  switch (value) {
    case "name-asc":
      return { sortBy: "name", sortDirection: "asc" as const };
    case "name-desc":
      return { sortBy: "name", sortDirection: "desc" as const };
    case "start-asc":
      return { sortBy: "starttime", sortDirection: "asc" as const };
    case "created-desc":
      return { sortBy: "createdat", sortDirection: "desc" as const };
    case "created-asc":
      return { sortBy: "createdat", sortDirection: "asc" as const };
    case "start-desc":
    default:
      return { sortBy: "starttime", sortDirection: "desc" as const };
  }
};

const Contests: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const PAGE_SIZE = 10;
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingContest, setEditingContest] = useState<Contest | null>(null);
  const [form] = Form.useForm<ContestFormValues>();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [searchValue, setSearchValue] = useState("");
  const [keyword, setKeyword] = useState("");
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(
    null
  );
  const [sortOption, setSortOption] = useState("start-desc");
  const [deleteTarget, setDeleteTarget] = useState<Contest | null>(null);
  const [confirmName, setConfirmName] = useState("");
  const { data: contestResult, isLoading } = useQuery<PaginatedResult<Contest>>({
    queryKey: [
      "contests",
      {
        page,
        statusFilter,
        keyword,
        dateRange,
        sortOption,
      },
    ],
    queryFn: () =>
      searchContests({
        page,
        pageSize: PAGE_SIZE,
        status: statusFilter,
        keyword: keyword || undefined,
        from: dateRange?.[0]?.toISOString(),
        to: dateRange?.[1]?.toISOString(),
        sortBy: mapSortOption(sortOption).sortBy,
        sortDirection: mapSortOption(sortOption).sortDirection,
      }),
    placeholderData: (previousData) => previousData,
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
      closeDeleteModal();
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
      width: 250,
      ellipsis: true,
    },
    {
      title: "Mô tả",
      dataIndex: "description",
      key: "description",
      width: 300,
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
            onClick={() => handleDelete(record)}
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

  const handleDelete = (contest: Contest) => {
    setDeleteTarget(contest);
    setConfirmName("");
  };

  const closeDeleteModal = () => {
    setDeleteTarget(null);
    setConfirmName("");
  };

  const confirmDelete = () => {
    if (deleteTarget) {
      deleteMutation.mutate(deleteTarget.id);
    }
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

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            allowClear
            placeholder="Trạng thái"
            style={{ width: 180 }}
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
              setPage(1);
            }}
            options={[
              { label: "Sắp diễn ra", value: "upcoming" },
              { label: "Đang diễn ra", value: "ongoing" },
              { label: "Đã kết thúc", value: "completed" },
            ]}
          />
          <Input.Search
            allowClear
            placeholder="Tìm theo tên hoặc mô tả"
            style={{ width: 260 }}
            value={searchValue}
            onChange={(event) => {
              const value = event.target.value;
              setSearchValue(value);
              if (!value) {
                setKeyword("");
                setPage(1);
              }
            }}
            onSearch={(value) => {
              setKeyword(value.trim());
              setSearchValue(value);
              setPage(1);
            }}
          />
          <RangePicker
            showTime
            placeholder={["Bắt đầu", "Kết thúc"]}
            value={dateRange ?? undefined}
            onChange={(values) => {
              if (!values || !values[0] || !values[1]) {
                setDateRange(null);
              } else {
                setDateRange([values[0], values[1]]);
              }
              setPage(1);
            }}
            format="DD/MM/YYYY HH:mm"
          />
          <Select
            value={sortOption}
            onChange={(value) => {
              setSortOption(value);
              setPage(1);
            }}
            style={{ width: 220 }}
            options={[
              { label: "Thời gian bắt đầu mới nhất", value: "start-desc" },
              { label: "Thời gian bắt đầu cũ nhất", value: "start-asc" },
              { label: "Tên A → Z", value: "name-asc" },
              { label: "Tên Z → A", value: "name-desc" },
              { label: "Tạo gần đây nhất", value: "created-desc" },
              { label: "Tạo lâu nhất", value: "created-asc" },
            ]}
          />
        </Space>
      </Card>

      <Table
        loading={isLoading}
        columns={columns}
        dataSource={contestResult?.data ?? []}
        rowKey="id"
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: contestResult?.total ?? 0,
          onChange: (nextPage) => setPage(nextPage),
          showSizeChanger: false,
        }}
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

      <Modal
        title="Xác nhận xóa cuộc thi"
        open={Boolean(deleteTarget)}
        onOk={confirmDelete}
        okButtonProps={{
          danger: true,
          disabled:
            !deleteTarget ||
            confirmName.trim() !== (deleteTarget?.name ?? "") ||
            deleteMutation.isPending,
          loading:
            deleteMutation.isPending &&
            deleteMutation.variables === deleteTarget?.id,
        }}
        onCancel={closeDeleteModal}
        okText="Xóa"
        cancelText="Hủy"
      >
        <p>
          Nhập chính xác tên cuộc thi&nbsp;
          <strong>{deleteTarget?.name}</strong> để xác nhận xóa.
        </p>
        <Input
          autoFocus
          placeholder="Nhập tên cuộc thi"
          value={confirmName}
          onChange={(event) => setConfirmName(event.target.value)}
          disabled={deleteMutation.isPending}
        />
      </Modal>
    </div>
  );
};

export default Contests;
