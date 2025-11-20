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
  message,
  Spin,
  Empty,
  Space,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { EyeOutlined, CheckOutlined, WarningOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchViolations, updateViolation } from "../../services/violationService";
import type { Violation } from "../../types";

const { TextArea } = Input;

const Violations: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedViolation, setSelectedViolation] = useState<Violation | null>(
    null
  );
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [handleModalVisible, setHandleModalVisible] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterSeverity, setFilterSeverity] = useState<string>("all");

  const violationsQuery = useQuery({
    queryKey: ["violations"],
    queryFn: fetchViolations,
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

  const filteredViolations = (violationsQuery.data ?? []).filter((v) => {
    if (filterStatus !== "all" && v.handled.toString() !== filterStatus)
      return false;
    if (filterSeverity !== "all" && v.severity !== filterSeverity) return false;
    return true;
  });

  const unhandledCount =
    violationsQuery.data?.filter((v) => !v.handled).length ?? 0;
  const highSeverityCount =
    violationsQuery.data?.filter((v) => v.severity === "high").length ?? 0;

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
              {violationsQuery.data?.length ?? 0}
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div style={{ marginBottom: 16, display: "flex", gap: 16 }}>
          <Select
            style={{ width: 200 }}
            placeholder="Lọc theo trạng thái"
            value={filterStatus}
            onChange={setFilterStatus}
          >
            <Select.Option value="all">Tất cả trạng thái</Select.Option>
            <Select.Option value="false">Chưa xử lý</Select.Option>
            <Select.Option value="true">Đã xử lý</Select.Option>
          </Select>
          <Select
            style={{ width: 200 }}
            placeholder="Lọc theo mức độ"
            value={filterSeverity}
            onChange={setFilterSeverity}
          >
            <Select.Option value="all">Tất cả mức độ</Select.Option>
            <Select.Option value="high">Cao</Select.Option>
            <Select.Option value="medium">Trung bình</Select.Option>
            <Select.Option value="low">Thấp</Select.Option>
          </Select>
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
        ) : filteredViolations.length ? (
          <Table
            columns={columns}
            dataSource={filteredViolations}
            rowKey="id"
            pagination={{ pageSize: 10 }}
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
