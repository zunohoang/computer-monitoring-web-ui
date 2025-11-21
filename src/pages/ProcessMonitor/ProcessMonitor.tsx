import React, { useState } from "react";
import {
  Card,
  Table,
  Tag,
  Modal,
  Descriptions,
  Timeline,
  Space,
  Select,
  Input,
  InputNumber,
  Spin,
  Empty,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  EyeOutlined,
  PlayCircleOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import type { PaginatedResult, Process } from "../../types";
import { searchProcesses } from "../../services/processService";

const ProcessMonitor: React.FC = () => {
  const [selectedProcess, setSelectedProcess] = useState<Process | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const PAGE_SIZE = 15;
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [attemptIdFilter, setAttemptIdFilter] = useState<number | undefined>();
  const [keywordValue, setKeywordValue] = useState("");
  const [keyword, setKeyword] = useState("");

  const processQuery = useQuery<PaginatedResult<Process>>({
    queryKey: ["processes", { page, statusFilter, attemptIdFilter, keyword }],
    queryFn: () =>
      searchProcesses({
        page,
        pageSize: PAGE_SIZE,
        status: statusFilter,
        attemptId: attemptIdFilter,
        name: keyword || undefined,
      }),
    placeholderData: (previousData) => previousData,
  });

  const processes = processQuery.data?.data ?? [];
  const summary = processQuery.data?.summary as
    | { status?: Record<string, number> }
    | undefined;
  const runningCount = summary?.status?.running ?? 0;
  const stoppedCount = summary?.status?.stopped ?? 0;

  const formatDateTime = (value?: string) =>
    value ? new Date(value).toLocaleString("vi-VN") : "-";

  const columns: ColumnsType<Process> = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 60,
    },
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
      width: 150,
      render: (name: string) => <strong>{name}</strong>,
    },
    {
      title: "Mã SV",
      key: "std",
      width: 100,
      render: (_, record) => record.studentCode ?? "N/A",
    },
    {
      title: "Họ tên",
      key: "student_name",
      width: 180,
      render: (_, record) => record.studentName ?? "N/A",
    },
    {
      title: "Thời gian bắt đầu",
      dataIndex: "startedAt",
      key: "startTime",
      width: 160,
      render: (_: string, record) =>
        formatDateTime(record.startedAt ?? record.startTime),
    },
    {
      title: "Thời gian kết thúc",
      dataIndex: "endedAt",
      key: "endTime",
      width: 160,
      render: (_: string, record) =>
        record.endedAt || record.endTime
          ? formatDateTime(record.endedAt ?? record.endTime)
          : "-",
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 120,
      render: (status: string) => (
        <Tag
          color={status === "running" ? "green" : "default"}
          icon={
            status === "running" ? <PlayCircleOutlined /> : <StopOutlined />
          }
        >
          {status === "running" ? "Đang chạy" : "Đã dừng"}
        </Tag>
      ),
    },
    {
      title: "Thao tác",
      key: "action",
      width: 100,
      fixed: "right",
      render: (_, record) => (
        <a onClick={() => handleViewDetail(record)}>
          <EyeOutlined /> Chi tiết
        </a>
      ),
    },
  ];

  const handleViewDetail = (process: Process) => {
    setSelectedProcess(process);
    setDetailModalVisible(true);
  };

  const getProcessDuration = (start?: string, end?: string) => {
    if (!start) {
      return "N/A";
    }
    const startTime = new Date(start).getTime();
    const endTime = end ? new Date(end).getTime() : Date.now();
    const duration = Math.floor((endTime - startTime) / 1000);

    const hours = Math.floor(duration / 3600);
    const minutes = Math.floor((duration % 3600) / 60);
    const seconds = duration % 60;

    return `${hours}h ${minutes}m ${seconds}s`;
  };

  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Giám sát Tiến trình</h1>

      <Card>
        <div style={{ marginBottom: 16 }}>
          <Tag color="green" icon={<PlayCircleOutlined />}>
            Đang chạy: {runningCount}
          </Tag>
          <Tag color="default" icon={<StopOutlined />}>
            Đã dừng: {stoppedCount}
          </Tag>
        </div>
        <Card style={{ marginBottom: 16 }}>
          <Space wrap>
            <Select
              allowClear
              placeholder="Trạng thái"
              style={{ width: 160 }}
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value);
                setPage(1);
              }}
              options={[
                { label: "Đang chạy", value: "running" },
                { label: "Đã dừng", value: "stopped" },
              ]}
            />
            <InputNumber
              placeholder="Attempt ID"
              value={attemptIdFilter}
              onChange={(value) => {
                setAttemptIdFilter(value ?? undefined);
                setPage(1);
              }}
            />
            <Input.Search
              allowClear
              placeholder="Tên tiến trình"
              style={{ width: 220 }}
              value={keywordValue}
              onChange={(event) => {
                const value = event.target.value;
                setKeywordValue(value);
                if (!value) {
                  setKeyword("");
                  setPage(1);
                }
              }}
              onSearch={(value) => {
                setKeyword(value.trim());
                setKeywordValue(value);
                setPage(1);
              }}
            />
          </Space>
        </Card>

        {processQuery.isLoading ? (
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
        ) : processes.length ? (
          <Table
            columns={columns}
            dataSource={processes}
            rowKey="id"
            pagination={{
              current: page,
              pageSize: PAGE_SIZE,
              total: processQuery.data?.total ?? 0,
              onChange: (nextPage) => setPage(nextPage),
              showSizeChanger: false,
            }}
            scroll={{ x: 1300 }}
          />
        ) : (
          <Empty description="Chưa có tiến trình nào" />
        )}
      </Card>

      <Modal
        title="Chi tiết Tiến trình"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={null}
        width={800}
      >
        {selectedProcess && (
          <div>
            <Descriptions bordered column={2}>
              <Descriptions.Item label="ID">
                {selectedProcess.id}
              </Descriptions.Item>
              <Descriptions.Item label="PID">
                {selectedProcess.pid}
              </Descriptions.Item>
              <Descriptions.Item label="Tên tiến trình" span={2}>
                <strong>{selectedProcess.name}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Parent ID">
                {selectedProcess.parentId || "Root"}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag
                  color={
                    selectedProcess.status === "running" ? "green" : "default"
                  }
                >
                  {selectedProcess.status === "running"
                    ? "Đang chạy"
                    : "Đã dừng"}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Mã sinh viên">
                {selectedProcess.studentCode ?? "N/A"}
              </Descriptions.Item>
              <Descriptions.Item label="Họ tên">
                {selectedProcess.studentName ?? "N/A"}
              </Descriptions.Item>
              <Descriptions.Item label="Cuộc thi" span={2}>
                {selectedProcess.contestName ?? "N/A"}
              </Descriptions.Item>
              <Descriptions.Item label="Thời gian bắt đầu" span={2}>
                {formatDateTime(selectedProcess.startedAt ?? selectedProcess.startTime)}
              </Descriptions.Item>
              <Descriptions.Item label="Thời gian kết thúc" span={2}>
                {selectedProcess.endTime
                  ? formatDateTime(selectedProcess.endedAt ?? selectedProcess.endTime)
                  : "Đang chạy"}
              </Descriptions.Item>
              <Descriptions.Item label="Thời gian chạy" span={2}>
                {getProcessDuration(
                  selectedProcess.startedAt ?? selectedProcess.startTime,
                  selectedProcess.endedAt ?? selectedProcess.endTime
                )}
              </Descriptions.Item>
            </Descriptions>
            
            <Card title="Timeline" style={{ marginTop: 16 }}>
              <Timeline
                items={[
                  {
                    color: "green",
                    children: (
                      <>
                        <strong>Tiến trình bắt đầu</strong>
                        <br />
                    {formatDateTime(selectedProcess.startedAt ?? selectedProcess.startTime)}
                      </>
                    ),
                  },
                  selectedProcess.endedAt ?? selectedProcess.endTime
                    ? {
                        color: "red",
                        children: (
                          <>
                            <strong>Tiến trình kết thúc</strong>
                            <br />
                        {formatDateTime(selectedProcess.endedAt ?? selectedProcess.endTime)}
                          </>
                        ),
                      }
                    : {
                        color: "blue",
                        children: <strong>Đang chạy...</strong>,
                      },
                ]}
              />
            </Card>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ProcessMonitor;
