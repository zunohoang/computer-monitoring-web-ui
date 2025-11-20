import React from "react";
import {
  Table,
  Tag,
  Card,
  Space,
  Select,
  InputNumber,
  Spin,
  Empty,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useQuery } from "@tanstack/react-query";
import { fetchAuditLogs } from "../../services/auditLogService";
import type { AuditLog, PaginatedResult } from "../../types";

const PAGE_SIZE = 20;

const Logs: React.FC = () => {
  const [typeFilter, setTypeFilter] = React.useState<string | undefined>();
  const [attemptIdFilter, setAttemptIdFilter] = React.useState<number | undefined>();
  const [page, setPage] = React.useState(1);

  const logsQuery = useQuery<PaginatedResult<AuditLog>>({
    queryKey: ["auditLogs", { page, typeFilter, attemptIdFilter }],
    queryFn: () =>
      fetchAuditLogs({
        page,
        pageSize: PAGE_SIZE,
        type: typeFilter,
        attemptId: attemptIdFilter,
      }),
    placeholderData: (previousData) => previousData,
  });

  const columns: ColumnsType<AuditLog> = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 60,
    },
    {
      title: "Loại",
      dataIndex: "type",
      key: "type",
      width: 140,
      render: (type: string) => (
        <Tag color="blue" style={{ textTransform: "uppercase" }}>
          {type}
        </Tag>
      ),
    },
    {
      title: "Attempt",
      dataIndex: ["attempt", "studentCode"],
      key: "attempt",
      width: 200,
      render: (_, record) =>
        record.attempt
          ? `${record.attempt.studentCode ?? record.attempt.id} - ${
              record.attempt.studentName ?? record.attempt.fullName ?? "N/A"
            }`
          : record.attemptId || "Hệ thống",
    },
    {
      title: "Chi tiết",
      dataIndex: "details",
      key: "details",
      width: 360,
      ellipsis: true,
    },
    {
      title: "Thời gian",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 200,
      render: (date: string) => new Date(date).toLocaleString("vi-VN"),
    },
  ];

  const dataSource = logsQuery.data?.data ?? [];

  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Lịch sử Hoạt động</h1>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            allowClear
            placeholder="Loại log"
            style={{ width: 200 }}
            value={typeFilter}
            onChange={(value) => {
              setTypeFilter(value);
              setPage(1);
            }}
            options={[
              { label: "Process", value: "process" },
              { label: "telemetry", value: "telemetry" },
              { label: "violation", value: "violation" },
              { label: "login", value: "login" },
            ]}
          />
          <InputNumber
            placeholder="Attempt ID"
            min={1}
            value={attemptIdFilter}
            onChange={(value) => {
              setAttemptIdFilter(value ?? undefined);
              setPage(1);
            }}
          />
        </Space>
      </Card>

      <Card>
        {logsQuery.isLoading ? (
          <div
            style={{
              minHeight: 160,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Spin tip="Đang tải nhật ký..." />
          </div>
        ) : dataSource.length ? (
          <Table
            columns={columns}
            dataSource={dataSource}
            rowKey="id"
            pagination={{
              current: page,
              pageSize: PAGE_SIZE,
              total: logsQuery.data?.total ?? 0,
              onChange: setPage,
              showSizeChanger: false,
            }}
            scroll={{ x: 900 }}
          />
        ) : (
          <Empty description="Không tìm thấy log phù hợp" />
        )}
      </Card>
    </div>
  );
};

export default Logs;
