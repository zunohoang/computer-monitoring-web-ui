import React, { useState } from "react";
import {
  Table,
  Button,
  Tag,
  Card,
  Descriptions,
  Modal,
  Select,
  Input,
  InputNumber,
  message,
  Spin,
  Empty,
  Space,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { EyeOutlined, CheckOutlined, WarningOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  searchViolations,
  updateViolation,
} from "../../services/violationService";
import type { PaginatedResult, Violation } from "../../types";

const { TextArea } = Input;

const Violations: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedViolation, setSelectedViolation] = useState<Violation | null>(
    null
  );
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [handleModalVisible, setHandleModalVisible] = useState(false);
  const PAGE_SIZE = 10;
  const [filterStatus, setFilterStatus] = useState<string | undefined>();
  const [filterSeverity, setFilterSeverity] = useState<string | undefined>();
  const [attemptIdFilter, setAttemptIdFilter] = useState<number | undefined>();
  const [keywordValue, setKeywordValue] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);

  const violationsQuery = useQuery<PaginatedResult<Violation>>({
    queryKey: [
      "violations",
      { page, filterStatus, filterSeverity, attemptIdFilter, keyword },
    ],
    queryFn: () =>
      searchViolations({
        page,
        pageSize: PAGE_SIZE,
        severity: filterSeverity,
        handled:
          filterStatus === undefined ? undefined : filterStatus === "true",
        attemptId: attemptIdFilter,
        keyword: keyword || undefined,
      }),
    placeholderData: (previousData) => previousData,
  });

  const handleMutation = useMutation({
    mutationFn: (payload: { id: number; note?: string }) =>
      updateViolation(payload.id, { handled: true, note: payload.note }),
    onSuccess: () => {
      message.success("Đã đánh dấu vi phạm là đã xử lý");
      queryClient.invalidateQueries({ queryKey: ["violations"] });
      setHandleModalVisible(false);
    },
    onError: (error: Error) => {
      message.error(error.message);
    },
  });

  const columns: ColumnsType<Violation> = [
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
      width: 120,
      render: (value?: number) => value ?? "N/A",
    },
    {
      title: "Cuộc thi",
      dataIndex: "contestName",
      key: "contestName",
      ellipsis: true,
      width: 200,
      render: (value?: string) => value || "Không xác định",
    },
    {
      title: "Mô tả",
      dataIndex: "text",
      key: "text",
      width: 260,
      ellipsis: true,
      render: (_, record) => record.text || record.note || "Không có mô tả",
    },
    {
      title: "Mức độ",
      dataIndex: "severity",
      key: "severity",
      width: 120,
      filters: [
        { text: "Cao", value: "high" },
        { text: "Trung bình", value: "medium" },
        { text: "Thấp", value: "low" },
      ],
      onFilter: (value, record) => record.severity === value,
      render: (severity?: string) => {
        const config = {
          high: { color: "red", text: "Cao" },
          medium: { color: "orange", text: "Trung bình" },
          low: { color: "blue", text: "Thấp" },
        };
        const { color, text } = config[severity as keyof typeof config] ?? {
          color: "default",
          text: "Không rõ",
        };
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: "Trạng thái",
      dataIndex: "handled",
      key: "handled",
      width: 140,
      filters: [
        { text: "Đã xử lý", value: true },
        { text: "Chưa xử lý", value: false },
      ],
      onFilter: (value, record) => record.handled === value,
      render: (handled: boolean) => (
        <Tag
          color={handled ? "green" : "orange"}
          icon={handled ? <CheckOutlined /> : <WarningOutlined />}
        >
          {handled ? "Đã xử lý" : "Chưa xử lý"}
        </Tag>
      ),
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
      width: 200,
      render: (_, record) => (
        <Space style={{ display: "flex", gap: 8 }}>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            Chi tiết
          </Button>
          {!record.handled && (
            <Button
              type="link"
              icon={<CheckOutlined />}
              onClick={() => handleMarkAsHandled(record)}
            >
              Xử lý
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const handleViewDetail = (violation: Violation) => {
    setSelectedViolation(violation);
    setDetailModalVisible(true);
  };

  const handleMarkAsHandled = (violation: Violation) => {
    setSelectedViolation(violation);
    setHandleModalVisible(true);
  };

  const confirmHandle = (values: { note?: string }) => {
    if (selectedViolation) {
      handleMutation.mutate({ id: selectedViolation.id, note: values.note });
    }
  };

  const summary = violationsQuery.data?.summary as
    | { handled?: Record<string, number>; severity?: Record<string, number> }
    | undefined;
  const unhandledCount = summary?.handled?.pending ?? 0;
  const highSeverityCount = summary?.severity?.high ?? 0;
  const totalViolations = violationsQuery.data?.total ?? 0;

  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Quản lý Vi phạm</h1>

      <div
        style={{
          marginBottom: 16,
          display: "flex",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <Card style={{ flex: 1, minWidth: 180 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 16 }}>Chưa xử lý</div>
            <div style={{ fontSize: 32, fontWeight: "bold", color: "#ff4d4f" }}>
              {unhandledCount}
            </div>
          </div>
        </Card>
        <Card style={{ flex: 1, minWidth: 180 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 16 }}>Mức độ cao</div>
            <div style={{ fontSize: 32, fontWeight: "bold", color: "#faad14" }}>
              {highSeverityCount}
            </div>
          </div>
        </Card>
        <Card style={{ flex: 1, minWidth: 180 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 16 }}>Tổng vi phạm</div>
            <div style={{ fontSize: 32, fontWeight: "bold", color: "#1890ff" }}>
              {totalViolations}
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div style={{ marginBottom: 16, display: "flex", gap: 16 }}>
          <Select
            style={{ width: 200 }}
            placeholder="Lọc theo trạng thái"
            allowClear
            value={filterStatus}
            onChange={(value) => {
              setFilterStatus(value);
              setPage(1);
            }}
            options={[
              { label: "Chưa xử lý", value: "false" },
              { label: "Đã xử lý", value: "true" },
            ]}
          />
          <Select
            style={{ width: 200 }}
            placeholder="Lọc theo mức độ"
            allowClear
            value={filterSeverity}
            onChange={(value) => {
              setFilterSeverity(value);
              setPage(1);
            }}
            options={[
              { label: "Cao", value: "high" },
              { label: "Trung bình", value: "medium" },
              { label: "Thấp", value: "low" },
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
            placeholder="Từ khóa"
            style={{ width: 200 }}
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
        </div>

        {violationsQuery.isLoading ? (
          <div
            style={{
              minHeight: 160,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Spin tip="Đang tải danh sách vi phạm..." />
          </div>
        ) : (violationsQuery.data?.data ?? []).length ? (
          <Table
            columns={columns}
            dataSource={violationsQuery.data?.data ?? []}
            rowKey="id"
            pagination={{
              current: page,
              pageSize: PAGE_SIZE,
              total: totalViolations,
              onChange: (nextPage) => setPage(nextPage),
              showSizeChanger: false,
            }}
            scroll={{ x: 1200 }}
          />
        ) : (
          <Empty description="Không có vi phạm nào phù hợp" />
        )}
      </Card>

      <Modal
        title="Chi tiết vi phạm"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            Đóng
          </Button>,
        ]}
        width={700}
      >
        {selectedViolation && (
          <Descriptions bordered column={2}>
            <Descriptions.Item label="ID">
              {selectedViolation.id}
            </Descriptions.Item>
            <Descriptions.Item label="Mã sinh viên">
              {selectedViolation.sbd || "N/A"}
            </Descriptions.Item>
            <Descriptions.Item label="Cuộc thi" span={2}>
              {selectedViolation.contestName || "Không xác định"}
            </Descriptions.Item>
            <Descriptions.Item label="Mô tả" span={2}>
              {selectedViolation.text || selectedViolation.note || "Không có"}
            </Descriptions.Item>
            <Descriptions.Item label="Mức độ">
              <Tag
                color={
                  selectedViolation.severity === "high"
                    ? "red"
                    : selectedViolation.severity === "medium"
                    ? "orange"
                    : "blue"
                }
              >
                {selectedViolation.severity === "high"
                  ? "Cao"
                  : selectedViolation.severity === "medium"
                  ? "Trung bình"
                  : "Thấp"}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Trạng thái">
              <Tag color={selectedViolation.handled ? "green" : "orange"}>
                {selectedViolation.handled ? "Đã xử lý" : "Chưa xử lý"}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Thời gian phát hiện" span={2}>
              {new Date(selectedViolation.createdAt).toLocaleString("vi-VN")}
            </Descriptions.Item>
            {selectedViolation.handled && (
              <Descriptions.Item label="Thời gian xử lý" span={2}>
                {selectedViolation.handledAt
                  ? new Date(selectedViolation.handledAt).toLocaleString(
                      "vi-VN"
                    )
                  : "N/A"}
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>

      <Modal
        title="Xử lý vi phạm"
        open={handleModalVisible}
        confirmLoading={handleMutation.isPending}
        onOk={() =>
          confirmHandle({ note: selectedViolation?.note || undefined })
        }
        onCancel={() => setHandleModalVisible(false)}
        okText="Xác nhận"
        cancelText="Hủy"
      >
        <p>Bạn có chắc chắn muốn đánh dấu vi phạm này là đã xử lý?</p>
        <TextArea
          rows={4}
          placeholder="Ghi chú (tùy chọn)"
          style={{ marginTop: 16 }}
          defaultValue={selectedViolation?.note}
          onChange={(e) => {
            if (selectedViolation) {
              setSelectedViolation({
                ...selectedViolation,
                note: e.target.value,
              });
            }
          }}
        />
      </Modal>
    </div>
  );
};

export default Violations;
