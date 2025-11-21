import React, { useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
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
  DatePicker,
  InputNumber,
  Popconfirm,
  Alert,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowLeftOutlined,
  EyeOutlined,
  EditOutlined,
  UploadOutlined,
  DeleteOutlined,
  DownloadOutlined,
  UserAddOutlined,
  PlusOutlined,
  BlockOutlined,
} from "@ant-design/icons";
import * as XLSX from "xlsx";
import { fetchContestDetail, exportContestData } from "../../services/contestService";
import {
  bulkImportContestLabels,
  createContestLabel,
  deleteContestLabel,
  updateContestLabel,
} from "../../services/contestSbdService";
import { createRoom, deleteRoom, updateRoom } from "../../services/roomService";
import {
  getBlacklistByContest,
  addProcessToBlacklist,
  updateProcessInBlacklist,
  deleteProcessFromBlacklist,
  initializeBlacklistForContest,
  type ProcessBlacklistItemRequest,
} from "../../services/processBlacklistService";
import type {
  ContestDetail as ContestDetailType,
  ContestLabel,
  Room,
  ProcessBlacklist,
} from "../../types";

const generateAccessCode = () =>
  `RM${Math.random().toString(36).substring(2, 6).toUpperCase()}${Date.now()
    .toString(36)
    .substring(4)
    .toUpperCase()}`;

const ContestDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [roomForm] = Form.useForm();
  const [editRoomForm] = Form.useForm();
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<ContestLabel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContestLabel | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [createRoomModalOpen, setCreateRoomModalOpen] = useState(false);
  const [editRoomModalOpen, setEditRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [blacklistModalOpen, setBlacklistModalOpen] = useState(false);
  const [addBlacklistModalOpen, setAddBlacklistModalOpen] = useState(false);
  const [editBlacklistModalOpen, setEditBlacklistModalOpen] = useState(false);
  const [editingBlacklist, setEditingBlacklist] = useState<ProcessBlacklist | null>(null);
  const [blacklistForm] = Form.useForm();
  const [editBlacklistForm] = Form.useForm();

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

  const {
    data: blacklist,
    isLoading: isLoadingBlacklist,
    refetch: refetchBlacklist,
  } = useQuery({
    queryKey: ["blacklist", contestId],
    queryFn: () => getBlacklistByContest(contestId),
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

  const updateStudentMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: { sbd: number; fullName: string };
    }) =>
      updateContestLabel(id, {
        sbd: payload.sbd,
        fullName: payload.fullName,
        contestId,
        userId: selectedStudent?.userId ?? 1,
      }),
    onSuccess: () => {
      message.success("Đã cập nhật thí sinh");
      queryClient.invalidateQueries({ queryKey: ["contest", contestId] });
      editForm.resetFields();
      setSelectedStudent(null);
      setEditModalOpen(false);
    },
    onError: (error: Error) => message.error(error.message),
  });

  const createRoomMutation = useMutation({
    mutationFn: ({
      registrationRange,
      capacity,
    }: {
      registrationRange: [Dayjs, Dayjs];
      capacity?: number;
    }) => {
      const accessCode = generateAccessCode();
      return createRoom({
        contestId,
        accessCode,
        rgStartTime: registrationRange[0].toISOString(),
        rgEndTime: registrationRange[1].toISOString(),
        capacity,
      });
    },
    onSuccess: () => {
      message.success("Đã tạo phòng thi");
      queryClient.invalidateQueries({ queryKey: ["contest", contestId] });
      roomForm.resetFields();
      setCreateRoomModalOpen(false);
    },
    onError: (error: Error) => message.error(error.message),
  });

  const updateRoomMutation = useMutation({
    mutationFn: ({
      roomId,
      registrationRange,
      capacity,
    }: {
      roomId: number;
      registrationRange: [Dayjs, Dayjs];
      capacity?: number;
    }) =>
      updateRoom(roomId, {
        contestId,
        rgStartTime: registrationRange[0].toISOString(),
        rgEndTime: registrationRange[1].toISOString(),
        capacity,
      }),
    onSuccess: () => {
      message.success("Đã cập nhật phòng thi");
      queryClient.invalidateQueries({ queryKey: ["contest", contestId] });
      setEditRoomModalOpen(false);
      setEditingRoom(null);
      editRoomForm.resetFields();
    },
    onError: (error: Error) => message.error(error.message),
  });

  const deleteRoomMutation = useMutation({
    mutationFn: (roomId: number) => deleteRoom(roomId),
    onSuccess: () => {
      message.success("Đã xóa phòng thi");
      queryClient.invalidateQueries({ queryKey: ["contest", contestId] });
    },
    onError: (error: Error) => message.error(error.message),
  });

  const addBlacklistMutation = useMutation({
    mutationFn: (request: ProcessBlacklistItemRequest) =>
      addProcessToBlacklist(contestId, request),
    onSuccess: () => {
      message.success("Đã thêm process vào blacklist");
      refetchBlacklist();
      blacklistForm.resetFields();
      setAddBlacklistModalOpen(false);
    },
    onError: (error: Error) => message.error(error.message),
  });

  const updateBlacklistMutation = useMutation({
    mutationFn: ({
      processId,
      request,
    }: {
      processId: number;
      request: ProcessBlacklistItemRequest;
    }) => updateProcessInBlacklist(contestId, processId, request),
    onSuccess: () => {
      message.success("Đã cập nhật process trong blacklist");
      refetchBlacklist();
      editBlacklistForm.resetFields();
      setEditingBlacklist(null);
      setEditBlacklistModalOpen(false);
    },
    onError: (error: Error) => message.error(error.message),
  });

  const deleteBlacklistMutation = useMutation({
    mutationFn: (processId: number) =>
      deleteProcessFromBlacklist(contestId, processId),
    onSuccess: () => {
      message.success("Đã xóa process khỏi blacklist");
      refetchBlacklist();
    },
    onError: (error: Error) => message.error(error.message),
  });

  const initializeBlacklistMutation = useMutation({
    mutationFn: () => initializeBlacklistForContest(contestId),
    onSuccess: () => {
      message.success("Đã khởi tạo blacklist cho contest");
      refetchBlacklist();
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
    setDeleteTarget(record);
    setDeleteConfirm("");
  };

  const closeDeleteStudentModal = () => {
    setDeleteTarget(null);
    setDeleteConfirm("");
  };

  const confirmDeleteStudent = () => {
    if (deleteTarget) {
      deleteStudentMutation.mutate(deleteTarget.id, {
        onSuccess: () => {
          closeDeleteStudentModal();
        },
        onError: () => {
          setDeleteConfirm("");
        },
      });
    }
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

  const exportContestDataMutation = useMutation({
    mutationFn: exportContestData,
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
                "Mã phòng": s.roomCode,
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
              "Mã phòng": s.roomCode,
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
          ["THỐNG KÊ CUỘC THI"],
          ["Tên cuộc thi", data.contest.name],
          ["Mô tả", data.contest.description || ""],
          ["Thời gian bắt đầu", data.contest.startTime || ""],
          ["Thời gian kết thúc", data.contest.endTime || ""],
          [],
          ["TỔNG HỢP"],
          ["Tổng số thí sinh", data.summary.totalStudents],
          ["Tổng số phòng", data.summary.totalRooms],
          ["Tổng số lượt tham gia", data.summary.totalAttempts],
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
        
        XLSX.utils.book_append_sheet(wb, ws, "Dữ liệu cuộc thi");

        // Xuất file
        const fileName = `export_${data.contest.name}_${new Date().toISOString().split('T')[0]}.xlsx`;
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

  const handleExportContestData = () => {
    if (!contestId) return;
    exportContestDataMutation.mutate(contestId);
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
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button
            size="small"
            type="link"
            onClick={() => {
              setSelectedStudent(record);
              editForm.setFieldsValue({
                std: record.sbd,
                fullName: record.fullName,
              });
              setEditModalOpen(true);
            }}
          >
            Sửa
          </Button>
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
        </Space>
      ),
    },
  ];

  const blacklistColumns: ColumnsType<ProcessBlacklist> = [
    {
      title: "STT",
      key: "index",
      width: 60,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Tên process",
      dataIndex: "name",
      key: "name",
      ellipsis: true,
    },
    {
      title: "Mô tả",
      dataIndex: "description",
      key: "description",
      ellipsis: true,
      render: (text?: string) => text || "-",
    },
    {
      title: "Thao tác",
      key: "action",
      width: 180,
      render: (_, record) => (
        <Space size="small">
          <Button
            size="small"
            type="link"
            icon={<EditOutlined />}
            onClick={() => {
              setEditingBlacklist(record);
              editBlacklistForm.setFieldsValue({
                name: record.name,
                description: record.description || "",
              });
              setEditBlacklistModalOpen(true);
            }}
          >
            Sửa
          </Button>
          <Popconfirm
            title="Xóa process khỏi blacklist?"
            description="Process sẽ bị xóa khỏi danh sách blacklist của contest này."
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{
              danger: true,
              loading:
                deleteBlacklistMutation.isPending &&
                deleteBlacklistMutation.variables === record.id,
            }}
            onConfirm={() => deleteBlacklistMutation.mutate(record.id)}
            disabled={
              deleteBlacklistMutation.isPending &&
              deleteBlacklistMutation.variables === record.id
            }
          >
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              disabled={
                deleteBlacklistMutation.isPending &&
                deleteBlacklistMutation.variables === record.id
              }
            >
              Xóa
            </Button>
          </Popconfirm>
        </Space>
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
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/rooms/${record.id}`)}
          >
            Chi tiết
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setEditingRoom(record);
              editRoomForm.setFieldsValue({
                capacity: record.capacity,
                registrationRange:
                  record.rgStartTime && record.rgEndTime
                    ? [dayjs(record.rgStartTime), dayjs(record.rgEndTime)]
                    : undefined,
              });
              setEditRoomModalOpen(true);
            }}
          >
            Sửa
          </Button>
          <Popconfirm
            title="Xóa phòng thi?"
            description="Phòng sẽ bị xóa khỏi cuộc thi."
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{
              danger: true,
              loading:
                deleteRoomMutation.isPending &&
                deleteRoomMutation.variables === record.id,
            }}
            onConfirm={() => deleteRoomMutation.mutate(record.id)}
            disabled={
              deleteRoomMutation.isPending &&
              deleteRoomMutation.variables === record.id
            }
          >
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              disabled={
                deleteRoomMutation.isPending &&
                deleteRoomMutation.variables === record.id
              }
            >
              Xóa
            </Button>
          </Popconfirm>
        </Space>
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
        extra={
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={handleExportContestData}
            loading={exportContestDataMutation.isPending}
          >
            Xuất dữ liệu cuộc thi
          </Button>
        }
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

      <Card
        title="Danh sách Phòng thi"
        extra={
          <Button type="primary" onClick={() => setCreateRoomModalOpen(true)}>
            Tạo phòng mới
          </Button>
        }
        style={{ marginBottom: 24 }}
      >
        <Table
          columns={roomColumns}
          dataSource={contest.rooms}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 900 }}
          locale={{ emptyText: "Chưa có phòng thi" }}
        />
      </Card>

      <Card
        title="Danh sách Process Blacklist"
        extra={
          <Space>
            <Button
              type="default"
              icon={<BlockOutlined />}
              onClick={() => {
                setBlacklistModalOpen(true);
                refetchBlacklist();
              }}
            >
              Quản lý Blacklist
            </Button>
          </Space>
        }
      >
        <Alert
          type="info"
          showIcon
          message="Blacklist Process"
          description="Quản lý danh sách các process bị cấm trong cuộc thi này. Các process trong blacklist sẽ bị hệ thống phát hiện và cảnh báo khi thí sinh sử dụng."
          style={{ marginBottom: 16 }}
        />
        {isLoadingBlacklist ? (
          <Skeleton active />
        ) : blacklist && blacklist.length > 0 ? (
          <div>
            <p>
              <strong>Số lượng process trong blacklist:</strong> {blacklist.length}
            </p>
            <Table
              columns={blacklistColumns}
              dataSource={blacklist}
              rowKey="id"
              pagination={{ pageSize: 5 }}
              size="small"
            />
          </div>
        ) : (
          <Empty
            description="Chưa có process nào trong blacklist"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        )}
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

      <Modal
        title="Xác nhận xóa thí sinh"
        open={Boolean(deleteTarget)}
        onOk={confirmDeleteStudent}
        okButtonProps={{
          danger: true,
          disabled:
            !deleteTarget ||
            deleteConfirm.trim().toLowerCase() !==
              (deleteTarget?.fullName ?? "").toLowerCase() ||
            deleteStudentMutation.isPending,
          loading:
            deleteStudentMutation.isPending &&
            deleteStudentMutation.variables === deleteTarget?.id,
        }}
        onCancel={closeDeleteStudentModal}
        okText="Xóa"
        cancelText="Hủy"
      >
        <p>
          Nhập chính xác họ tên thí sinh&nbsp;
          <strong>{deleteTarget?.fullName}</strong> để xác nhận xóa khỏi contest.
        </p>
        <Input
          autoFocus
          placeholder="Nhập lại họ tên thí sinh"
          value={deleteConfirm}
          onChange={(event) => setDeleteConfirm(event.target.value)}
          disabled={deleteStudentMutation.isPending}
        />
      </Modal>

      <Modal
        title="Chỉnh sửa thí sinh"
        open={editModalOpen}
        onOk={async () => {
          try {
            const values = await editForm.validateFields();
            if (selectedStudent) {
              updateStudentMutation.mutate({
                id: selectedStudent.id,
                payload: {
                  sbd: Number(values.std),
                  fullName: values.fullName,
                },
              });
            }
          } catch {
            // validation errors already shown
          }
        }}
        okButtonProps={{ loading: updateStudentMutation.isPending }}
        onCancel={() => {
          setEditModalOpen(false);
          setSelectedStudent(null);
          editForm.resetFields();
        }}
        okText="Cập nhật"
        cancelText="Hủy"
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 20 }}>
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
        title="Tạo phòng thi"
        open={createRoomModalOpen}
        onOk={async () => {
          try {
            const values = await roomForm.validateFields();
            createRoomMutation.mutate({
              registrationRange: values.registrationRange,
              capacity: values.capacity,
            });
          } catch {
            // validation errors already surfaced
          }
        }}
        okButtonProps={{ loading: createRoomMutation.isPending }}
        onCancel={() => {
          setCreateRoomModalOpen(false);
          roomForm.resetFields();
        }}
        okText="Tạo phòng"
        cancelText="Hủy"
      >
        <Form form={roomForm} layout="vertical" style={{ marginTop: 20 }}>
          <Alert
            type="info"
            showIcon
            message="Mã phòng sẽ được hệ thống tạo tự động sau khi lưu."
            style={{ marginBottom: 16 }}
          />
          <Form.Item
            name="registrationRange"
            label="Khoảng thời gian mở đăng ký"
            rules={[{ required: true, message: "Vui lòng chọn thời gian" }]}
          >
            <DatePicker.RangePicker
              showTime
              format="DD/MM/YYYY HH:mm"
              style={{ width: "100%" }}
              placeholder={["Bắt đầu", "Kết thúc"]}
            />
          </Form.Item>
          <Form.Item
            name="capacity"
            label="Sức chứa"
            rules={[{ required: true, message: "Vui lòng nhập sức chứa" }]}
          >
            <InputNumber
              style={{ width: "100%" }}
              min={1}
              max={1000}
              placeholder="VD: 30"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Chỉnh sửa phòng thi"
        open={editRoomModalOpen}
        onOk={async () => {
          try {
            const values = await editRoomForm.validateFields();
            if (!editingRoom) return;
            updateRoomMutation.mutate({
              roomId: editingRoom.id,
              registrationRange: values.registrationRange,
              capacity: values.capacity,
            });
          } catch {
            // validation handled by form
          }
        }}
        okButtonProps={{ loading: updateRoomMutation.isPending }}
        cancelButtonProps={{ disabled: updateRoomMutation.isPending }}
        onCancel={() => {
          setEditRoomModalOpen(false);
          setEditingRoom(null);
          editRoomForm.resetFields();
        }}
        okText="Cập nhật"
        cancelText="Hủy"
      >
        <Form form={editRoomForm} layout="vertical" style={{ marginTop: 20 }}>
          <Alert
            type="info"
            showIcon
            message="Mã phòng được hệ thống tạo tự động và không thể chỉnh sửa."
            style={{ marginBottom: 16 }}
          />
          <Form.Item label="Mã phòng">
            <Input value={editingRoom?.accessCode ?? "Đang cập nhật..."} disabled />
          </Form.Item>
          <Form.Item
            name="registrationRange"
            label="Khoảng thời gian mở đăng ký"
            rules={[{ required: true, message: "Vui lòng chọn thời gian" }]}
          >
            <DatePicker.RangePicker
              showTime
              format="DD/MM/YYYY HH:mm"
              style={{ width: "100%" }}
              placeholder={["Bắt đầu", "Kết thúc"]}
            />
          </Form.Item>
          <Form.Item
            name="capacity"
            label="Sức chứa"
            rules={[{ required: true, message: "Vui lòng nhập sức chứa" }]}
          >
            <InputNumber
              style={{ width: "100%" }}
              min={1}
              max={1000}
              placeholder="VD: 30"
            />
          </Form.Item>
          </Form>
        </Modal>

      <Modal
        title="Quản lý Process Blacklist"
        open={blacklistModalOpen}
        onCancel={() => setBlacklistModalOpen(false)}
        footer={null}
        width={800}
      >
        <div style={{ marginBottom: 16 }}>
          <Space>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setAddBlacklistModalOpen(true)}
            >
              Thêm process
            </Button>
            <Button
              type="default"
              onClick={() => initializeBlacklistMutation.mutate()}
              loading={initializeBlacklistMutation.isPending}
            >
              Khởi tạo blacklist
            </Button>
          </Space>
        </div>
        {isLoadingBlacklist ? (
          <Skeleton active />
        ) : (
          <Table
            columns={blacklistColumns}
            dataSource={blacklist || []}
            rowKey="id"
            pagination={{ pageSize: 10 }}
            locale={{ emptyText: "Chưa có process nào trong blacklist" }}
          />
        )}
      </Modal>

      <Modal
        title="Thêm process vào blacklist"
        open={addBlacklistModalOpen}
        onOk={async () => {
          try {
            const values = await blacklistForm.validateFields();
            addBlacklistMutation.mutate({
              name: values.name,
              description: values.description,
            });
          } catch {
            // validation errors already shown
          }
        }}
        okButtonProps={{ loading: addBlacklistMutation.isPending }}
        onCancel={() => {
          setAddBlacklistModalOpen(false);
          blacklistForm.resetFields();
        }}
        okText="Thêm"
        cancelText="Hủy"
      >
        <Form form={blacklistForm} layout="vertical" style={{ marginTop: 20 }}>
          <Form.Item
            name="name"
            label="Tên process"
            rules={[
              { required: true, message: "Vui lòng nhập tên process" },
              {
                pattern: /^[a-zA-Z0-9._-]+$/,
                message: "Tên process chỉ được chứa chữ cái, số, dấu chấm, gạch dưới và gạch ngang",
              },
            ]}
          >
            <Input placeholder="Ví dụ: chrome.exe, notepad.exe" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea
              rows={3}
              placeholder="Mô tả về process này (tùy chọn)"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Chỉnh sửa process trong blacklist"
        open={editBlacklistModalOpen}
        onOk={async () => {
          try {
            const values = await editBlacklistForm.validateFields();
            if (editingBlacklist) {
              updateBlacklistMutation.mutate({
                processId: editingBlacklist.id,
                request: {
                  name: values.name,
                  description: values.description,
                },
              });
            }
          } catch {
            // validation errors already shown
          }
        }}
        okButtonProps={{ loading: updateBlacklistMutation.isPending }}
        onCancel={() => {
          setEditBlacklistModalOpen(false);
          setEditingBlacklist(null);
          editBlacklistForm.resetFields();
        }}
        okText="Cập nhật"
        cancelText="Hủy"
      >
        <Form form={editBlacklistForm} layout="vertical" style={{ marginTop: 20 }}>
          <Form.Item
            name="name"
            label="Tên process"
            rules={[
              { required: true, message: "Vui lòng nhập tên process" },
              {
                pattern: /^[a-zA-Z0-9._-]+$/,
                message: "Tên process chỉ được chứa chữ cái, số, dấu chấm, gạch dưới và gạch ngang",
              },
            ]}
          >
            <Input placeholder="Ví dụ: chrome.exe, notepad.exe" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea
              rows={3}
              placeholder="Mô tả về process này (tùy chọn)"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ContestDetail;
