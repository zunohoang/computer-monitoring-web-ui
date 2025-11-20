import React, { useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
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
  Form,
  Input,
  message,
  Space,
  Upload,
  Skeleton,
  Empty,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowLeftOutlined,
  EyeOutlined,
  UploadOutlined,
  DeleteOutlined,
  DownloadOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import * as XLSX from "xlsx";
import { fetchContestDetail } from "../../services/contestService";
import {
  bulkImportContestLabels,
  createContestLabel,
  deleteContestLabel,
} from "../../services/contestSbdService";
import type { ContestDetail as ContestDetailType, ContestLabel, Room } from "../../types";

const ContestDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [form] = Form.useForm();

  const contestId = Number(id);

  const {
    data: contest,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["contest", contestId],
    queryFn: () => fetchContestDetail(contestId),
    enabled: Number.isFinite(contestId),
  });

  const addStudentMutation = useMutation({
    mutationFn: createContestLabel,
    onSuccess: () => {
      message.success("Đã thêm thí sinh thành công");
      queryClient.invalidateQueries({ queryKey: ["contest", contestId] });
      form.resetFields();
      setIsAddModalOpen(false);
    },
    onError: (error: Error) => message.error(error.message),
  });

  const deleteStudentMutation = useMutation({
    mutationFn: (contestLabelId: number) => deleteContestLabel(contestLabelId),
    onSuccess: () => {
      message.success("Đã xóa thí sinh");
      queryClient.invalidateQueries({ queryKey: ["contest", contestId] });
    },
    onError: (error: Error) => message.error(error.message),
  });

  const bulkImportMutation = useMutation({
    mutationFn: (payload: { contestId: number; labels: { sbd: number; fullName: string }[] }) =>
      bulkImportContestLabels(payload.contestId, payload.labels),
    onSuccess: (res) => {
      message.success(res.message || "Đã import danh sách thí sinh");
      queryClient.invalidateQueries({ queryKey: ["contest", contestId] });
      setIsImportModalOpen(false);
    },
    onError: (error: Error) => message.error(error.message),
  });

  const handleAddStudent = async () => {
    try {
      const values = await form.validateFields();
      addStudentMutation.mutate({
        sbd: Number(values.std),
        fullName: values.fullName,
        contestId,
        userId: 1,
      });
    } catch {
      // validation errors already surfaced
    }
  };

  const handleDeleteStudent = (record: ContestLabel) => {
    Modal.confirm({
      title: "Xác nhận xóa",
      content: `Bạn có chắc chắn muốn xóa thí sinh ${record.fullName} (${record.sbd})?`,
      okText: "Xóa",
      okType: "danger",
      cancelText: "Hủy",
      onOk: () => deleteStudentMutation.mutate(record.id),
    });
  };

  const handleImportExcel = async (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json<Record<string, string | number>>(worksheet);

        const labels = json
          .map((row) => ({
            sbd: Number(row["Mã sinh viên"] ?? row.std ?? row.MSV),
            fullName: String(row["Họ tên"] ?? row.fullName ?? row.name ?? ""),
          }))
          .filter((entry) => entry.sbd && entry.fullName);

        if (!labels.length) {
          message.warning("Không tìm thấy dữ liệu hợp lệ trong file");
          return;
        }

        bulkImportMutation.mutate({ contestId, labels });
      } catch {
        message.error("Lỗi khi đọc file Excel. Vui lòng kiểm tra định dạng file.");
      }
    };
    reader.readAsBinaryString(file);
    return false;
  };

  const handleExportTemplate = () => {
    const template = [
      { "Mã sinh viên": "20210001", "Họ tên": "Nguyễn Văn A" },
      { "Mã sinh viên": "20210002", "Họ tên": "Trần Thị B" },
    ];
    const ws = XLSX.utils.json_to_sheet(template);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Danh sách");
    XLSX.writeFile(wb, "template_danh_sach_thi_sinh.xlsx");
  };

  const handleExportStudents = () => {
    if (!contest?.contestSbds?.length) {
      message.info("Chưa có dữ liệu thí sinh để xuất");
      return;
    }

    const data = contest.contestSbds.map((s) => ({
      "Mã sinh viên": s.sbd,
      "Họ tên": s.fullName,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Danh sách");
    XLSX.writeFile(wb, `danh_sach_thi_sinh_${contest.name}.xlsx`);
  };

  const studentColumns: ColumnsType<ContestLabel> = [
    {
      title: "STT",
      key: "index",
      width: 60,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Mã sinh viên",
      dataIndex: "sbd",
      key: "sbd",
      width: 140,
    },
    {
      title: "Họ tên",
      dataIndex: "fullName",
      key: "fullName",
      ellipsis: true,
    },
    {
      title: "Thao tác",
      key: "action",
      width: 120,
      render: (_, record) => (
        <Button
          danger
          size="small"
          icon={<DeleteOutlined />}
          onClick={() => handleDeleteStudent(record)}
          loading={
            deleteStudentMutation.isPending &&
            deleteStudentMutation.variables === record.id
          }
        >
          Xóa
        </Button>
      ),
    },
  ];

  const roomColumns: ColumnsType<Room> = [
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
      render: (code?: string) => (code ? <Tag color="blue">{code}</Tag> : "-"),
    },
    {
      title: "Sức chứa",
      dataIndex: "capacity",
      key: "capacity",
      width: 120,
      render: (capacity?: number) => capacity ?? "-",
    },
    {
      title: "Thời gian mở đăng ký",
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
      width: 100,
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/rooms/${record.id}`)}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  const stats = useMemo(() => {
    if (!contest) {
      return {
        totalRooms: 0,
        totalCapacity: 0,
        studentCount: 0,
      };
    }

    return {
      totalRooms: contest.rooms.length,
      totalCapacity: contest.rooms.reduce(
        (sum, room) => sum + (room.capacity ?? 0),
        0
      ),
      studentCount: contest.contestSbds.length,
    };
  }, [contest]);

  const renderStatus = (contestDetail?: ContestDetailType) => {
    if (!contestDetail) return <Tag color="default">Chưa có lịch</Tag>;
    const now = Date.now();
    const start = contestDetail.startTime
      ? new Date(contestDetail.startTime).getTime()
      : 0;
    const end = contestDetail.endTime
      ? new Date(contestDetail.endTime).getTime()
      : 0;

    if (start && end) {
      if (now < start) return <Tag color="blue">Sắp diễn ra</Tag>;
      if (now > end) return <Tag color="default">Đã kết thúc</Tag>;
      return <Tag color="green">Đang diễn ra</Tag>;
    }
    return <Tag color="default">Chưa có lịch</Tag>;
  };

  if (isLoading) {
    return (
      <div style={{ padding: 24 }}>
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  if (isError || !contest) {
    return (
      <div>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/contests")}
          style={{ marginBottom: 16 }}
        >
          Quay lại danh sách cuộc thi
        </Button>
        <Empty description="Không tìm thấy thông tin cuộc thi" />
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/contests")}
        >
          Quay lại danh sách cuộc thi
        </Button>
      </div>

      <Card
        title={<h2 style={{ margin: 0 }}>{contest.name}</h2>}
        style={{ marginBottom: 24 }}
      >
        <Descriptions bordered column={2}>
          <Descriptions.Item label="ID">{contest.id}</Descriptions.Item>
          <Descriptions.Item label="Trạng thái">
            {renderStatus(contest)}
          </Descriptions.Item>
          <Descriptions.Item label="Mô tả" span={2}>
            {contest.description || "Không có"}
          </Descriptions.Item>
          <Descriptions.Item label="Thời gian bắt đầu">
            {contest.startTime
              ? new Date(contest.startTime).toLocaleString("vi-VN")
              : "Chưa cập nhật"}
          </Descriptions.Item>
          <Descriptions.Item label="Thời gian kết thúc">
            {contest.endTime
              ? new Date(contest.endTime).toLocaleString("vi-VN")
              : "Chưa cập nhật"}
          </Descriptions.Item>
          <Descriptions.Item label="Người tạo">
            {contest.creator?.fullName || "N/A"}
          </Descriptions.Item>
          <Descriptions.Item label="Ngày tạo">
            {new Date(contest.createdAt).toLocaleString("vi-VN")}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={8}>
          <Card>
            <Statistic title="Tổng số phòng thi" value={stats.totalRooms} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <Card>
            <Statistic
              title="Tổng sức chứa"
              value={stats.totalCapacity}
              suffix="người"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <Card>
            <Statistic
              title="Số thí sinh được gán"
              value={stats.studentCount}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="Danh sách Thí sinh được phép tham gia"
        extra={
          <Space>
            <Button
              type="default"
              icon={<DownloadOutlined />}
              onClick={handleExportTemplate}
            >
              Tải file mẫu
            </Button>
            <Button
              type="default"
              icon={<DownloadOutlined />}
              onClick={handleExportStudents}
              disabled={!contest.contestSbds.length}
            >
              Xuất Excel
            </Button>
            <Button
              type="default"
              icon={<UploadOutlined />}
              onClick={() => setIsImportModalOpen(true)}
            >
              Import Excel
            </Button>
            <Button
              type="primary"
              icon={<UserAddOutlined />}
              onClick={() => setIsAddModalOpen(true)}
            >
              Thêm thí sinh
            </Button>
          </Space>
        }
        style={{ marginBottom: 24 }}
      >
        <Table
          columns={studentColumns}
          dataSource={contest.contestSbds}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 500 }}
          locale={{ emptyText: "Chưa có thí sinh nào" }}
        />
      </Card>

      <Card title="Danh sách Phòng thi">
        <Table
          columns={roomColumns}
          dataSource={contest.rooms}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 900 }}
          locale={{ emptyText: "Chưa có phòng thi" }}
        />
      </Card>

      <Modal
        title="Thêm thí sinh"
        open={isAddModalOpen}
        onOk={handleAddStudent}
        okButtonProps={{ loading: addStudentMutation.isPending }}
        onCancel={() => {
          setIsAddModalOpen(false);
          form.resetFields();
        }}
        okText="Thêm"
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 20 }}>
          <Form.Item
            name="std"
            label="Mã sinh viên"
            rules={[
              { required: true, message: "Vui lòng nhập mã sinh viên" },
              { pattern: /^\d+$/, message: "Mã sinh viên phải là số" },
            ]}
          >
            <Input placeholder="Ví dụ: 20210001" />
          </Form.Item>
          <Form.Item
            name="fullName"
            label="Họ tên"
            rules={[{ required: true, message: "Vui lòng nhập họ tên" }]}
          >
            <Input placeholder="Ví dụ: Nguyễn Văn A" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Import danh sách từ Excel"
        open={isImportModalOpen}
        onCancel={() => setIsImportModalOpen(false)}
        footer={null}
      >
        <div style={{ padding: "20px 0" }}>
          <p style={{ marginBottom: 16 }}>
            <strong>Hướng dẫn:</strong>
          </p>
          <ol style={{ marginBottom: 20 }}>
            <li>Tải file mẫu Excel bằng nút "Tải file mẫu"</li>
            <li>
              Điền thông tin thí sinh vào file Excel với 2 cột:
              <ul>
                <li>"Mã sinh viên" - Mã số sinh viên (số)</li>
                <li>"Họ tên" - Họ và tên đầy đủ</li>
              </ul>
            </li>
            <li>Upload file Excel đã điền thông tin</li>
          </ol>
          <Upload.Dragger
            name="file"
            accept=".xlsx,.xls"
            beforeUpload={handleImportExcel}
            showUploadList={false}
            disabled={bulkImportMutation.isPending}
          >
            <p className="ant-upload-drag-icon">
              <UploadOutlined style={{ fontSize: 48, color: "#1890ff" }} />
            </p>
            <p className="ant-upload-text">
              Click hoặc kéo file Excel vào đây để upload
            </p>
            <p className="ant-upload-hint">Hỗ trợ file .xlsx và .xls</p>
          </Upload.Dragger>
        </div>
      </Modal>
    </div>
  );
};

export default ContestDetail;
