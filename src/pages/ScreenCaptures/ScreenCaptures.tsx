/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useState, useEffect } from "react";
import {
  Card,
  Image,
  Row,
  Col,
  Button,
  Space,
  Tag,
  Modal,
  Descriptions,
  Spin,
  Empty,
  Select,
  Table,
  Pagination,
  message,
  Input,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  EyeOutlined,
  DownloadOutlined,
  PictureOutlined,
  ReloadOutlined,
  CameraOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAttemptScreenshots } from "../../services/uploadService";
import { searchAttempts } from "../../services/attemptService";
import { fetchContests } from "../../services/contestService";
import { useSignalR } from "../../contexts/SignalRContext";
import type { ScreenshotInfo, Attempt, Contest } from "../../types";

const ScreenCaptures: React.FC = () => {
  const { connection, isConnected } = useSignalR();
  const queryClient = useQueryClient();
  const [selectedImage, setSelectedImage] = useState<ScreenshotInfo | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedAttempt, setSelectedAttempt] = useState<Attempt | null>(null);
  const [screenshotPage, setScreenshotPage] = useState(1);
  const [attemptPage, setAttemptPage] = useState(1);
  const [contestFilter, setContestFilter] = useState<number | undefined>();
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [searchKeyword, setSearchKeyword] = useState<string>("");
  const [requestingScreenshot, setRequestingScreenshot] = useState(false);

  const SCREENSHOT_PAGE_SIZE = 24;
  const ATTEMPT_PAGE_SIZE = 10;

  // Fetch contests for filter
  const contestsQuery = useQuery({
    queryKey: ["contests"],
    queryFn: fetchContests,
  });

  // Fetch attempts with filters
  const attemptsQuery = useQuery({
    queryKey: ["attempts", attemptPage, contestFilter, statusFilter, searchKeyword],
    queryFn: () =>
      searchAttempts({
        page: attemptPage,
        pageSize: ATTEMPT_PAGE_SIZE,
        contestId: contestFilter ?? null,
        status: statusFilter,
        keyword: searchKeyword || undefined,
      }),
  });

  // Fetch screenshots for selected attempt
  const screenshotsQuery = useQuery({
    queryKey: ["screenshots", selectedAttempt?.id, screenshotPage],
    queryFn: () =>
      fetchAttemptScreenshots(selectedAttempt!.id, screenshotPage, SCREENSHOT_PAGE_SIZE),
    enabled: Boolean(selectedAttempt?.id),
  });

  // Listen for new screenshots
  useEffect(() => {
    if (!connection || !isConnected || !selectedAttempt) return;

    const handleScreenshotReceived = (payload: {
      attemptId: number;
      imageId: number;
      imageUrl: string;
    }) => {
      if (payload.attemptId === selectedAttempt.id) {
        message.success("Đã nhận ảnh chụp màn hình mới!");
        queryClient.invalidateQueries({
          queryKey: ["screenshots", selectedAttempt.id],
        });
      }
    };

    connection.on("ScreenshotReceived", handleScreenshotReceived);

    return () => {
      connection.off("ScreenshotReceived", handleScreenshotReceived);
    };
  }, [connection, isConnected, selectedAttempt, queryClient]);

  const handleSelectAttempt = (attempt: Attempt) => {
    setSelectedAttempt(attempt);
    setScreenshotPage(1);
  };

  const handleViewDetail = (image: ScreenshotInfo) => {
    setSelectedImage(image);
    setDetailModalVisible(true);
  };

  const handleRequestScreenshot = async () => {
    if (!selectedAttempt || !connection || !isConnected) {
      message.warning("Chưa chọn attempt hoặc chưa kết nối SignalR");
      return;
    }

    try {
      setRequestingScreenshot(true);
      await connection.invoke("RequestScreenshot", selectedAttempt.id);
      message.success("Đã gửi yêu cầu chụp màn hình!");
    } catch (error) {
      console.error("Error requesting screenshot:", error);
      message.error("Không thể gửi yêu cầu chụp màn hình");
    } finally {
      setRequestingScreenshot(false);
    }
  };

  const handleRefreshScreenshots = () => {
    if (selectedAttempt) {
      queryClient.invalidateQueries({
        queryKey: ["screenshots", selectedAttempt.id],
      });
    }
  };

  const attemptColumns: ColumnsType<Attempt> = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 80,
    },
    {
      title: "SBD",
      dataIndex: "sbd",
      key: "sbd",
      width: 100,
    },
    {
      title: "Họ tên",
      dataIndex: "fullName",
      key: "fullName",
      ellipsis: true,
    },
    {
      title: "Mã phòng",
      dataIndex: "roomAccessCode",
      key: "roomAccessCode",
      width: 120,
      render: (code?: string) => (code ? <Tag color="blue">{code}</Tag> : "-"),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 120,
      render: (status?: string) => {
        const color =
          status === "approved" || status === "started"
            ? "green"
            : status === "pending"
            ? "orange"
            : status === "rejected"
            ? "red"
            : "default";
        return <Tag color={color}>{status || "N/A"}</Tag>;
      },
    },
    {
      title: "Thao tác",
      key: "action",
      width: 120,
      render: (_, record) => (
        <Button
          type="primary"
          size="small"
          onClick={() => handleSelectAttempt(record)}
        >
          Chọn
        </Button>
      ),
    },
  ];

  const images = screenshotsQuery.data?.screenshots ?? [];
  const screenshotCount = screenshotsQuery.data?.totalCount ?? 0;
  const attempts = attemptsQuery.data?.data ?? [];
  const attemptTotal = attemptsQuery.data?.total ?? 0;

  return (
    <div>
      <div
        style={{
          marginBottom: 16,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <h1>Ảnh chụp Màn hình</h1>
        {selectedAttempt && (
          <Space>
            <Button
              icon={<CameraOutlined />}
              onClick={handleRequestScreenshot}
              loading={requestingScreenshot}
              disabled={!isConnected}
              type="primary"
            >
              Yêu cầu chụp màn hình
            </Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleRefreshScreenshots}
              loading={screenshotsQuery.isFetching}
            >
              Làm mới
            </Button>
          </Space>
        )}
      </div>

      <Row gutter={[16, 16]}>
        {/* Left Panel - Attempt List */}
        <Col xs={24} lg={10}>
          <Card
            title="Danh sách Attempts"
            extra={
              <Space>
                <Input
                  placeholder="Tìm kiếm..."
                  prefix={<SearchOutlined />}
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  style={{ width: 200 }}
                  allowClear
                />
              </Space>
            }
          >
            <Space direction="vertical" style={{ width: "100%" }} size="small">
              <Space wrap>
                <Select
                  placeholder="Lọc theo Contest"
                  style={{ width: 200 }}
                  allowClear
                  value={contestFilter}
                  onChange={setContestFilter}
                  loading={contestsQuery.isLoading}
                >
                  {contestsQuery.data?.map((contest: Contest) => (
                    <Select.Option key={contest.id} value={contest.id}>
                      {contest.name}
                    </Select.Option>
                  ))}
                </Select>
                <Select
                  placeholder="Lọc theo Status"
                  style={{ width: 150 }}
                  allowClear
                  value={statusFilter}
                  onChange={setStatusFilter}
                >
                  <Select.Option value="pending">Pending</Select.Option>
                  <Select.Option value="approved">Approved</Select.Option>
                  <Select.Option value="started">Started</Select.Option>
                  <Select.Option value="rejected">Rejected</Select.Option>
                </Select>
              </Space>
              <Table
                columns={attemptColumns}
                dataSource={attempts}
                rowKey="id"
                size="small"
                pagination={false}
                loading={attemptsQuery.isLoading}
                rowClassName={(record) =>
                  selectedAttempt?.id === record.id ? "ant-table-row-selected" : ""
                }
                onRow={(record) => ({
                  onClick: () => handleSelectAttempt(record),
                  style: { cursor: "pointer" },
                })}
              />
              {attemptTotal > ATTEMPT_PAGE_SIZE && (
                <Pagination
                  current={attemptPage}
                  total={attemptTotal}
                  pageSize={ATTEMPT_PAGE_SIZE}
                  onChange={setAttemptPage}
                  showSizeChanger={false}
                  style={{ textAlign: "center", marginTop: 16 }}
                />
              )}
            </Space>
          </Card>

          {selectedAttempt && (
            <Card title="Thông tin Attempt" style={{ marginTop: 16 }} size="small">
              <Descriptions column={1} size="small">
                <Descriptions.Item label="ID">{selectedAttempt.id}</Descriptions.Item>
                <Descriptions.Item label="SBD">{selectedAttempt.sbd}</Descriptions.Item>
                <Descriptions.Item label="Họ tên">
                  {selectedAttempt.fullName || "N/A"}
                </Descriptions.Item>
                <Descriptions.Item label="Mã phòng">
                  {selectedAttempt.roomAccessCode || "N/A"}
                </Descriptions.Item>
                <Descriptions.Item label="Trạng thái">
                  <Tag
                    color={
                      selectedAttempt.status === "approved" || selectedAttempt.status === "started"
                        ? "green"
                        : selectedAttempt.status === "pending"
                        ? "orange"
                        : "default"
                    }
                  >
                    {selectedAttempt.status || "N/A"}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="IP">
                  {selectedAttempt.ipAddress || "N/A"}
                </Descriptions.Item>
                <Descriptions.Item label="Địa điểm">
                  {selectedAttempt.location || "N/A"}
                </Descriptions.Item>
              </Descriptions>
            </Card>
          )}
        </Col>

        {/* Right Panel - Screenshots */}
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                <PictureOutlined />
                <span>
                  Ảnh chụp màn hình
                  {selectedAttempt && ` - Attempt #${selectedAttempt.id}`}
                </span>
              </Space>
            }
            extra={
              selectedAttempt && (
                <Space>
                  <Tag color="blue" icon={<PictureOutlined />}>
                    Tổng: {screenshotCount}
                  </Tag>
                </Space>
              )
            }
          >
            {!selectedAttempt ? (
              <Empty
                description="Chọn một attempt từ danh sách bên trái để xem ảnh chụp màn hình"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ) : screenshotsQuery.isLoading ? (
              <div
                style={{
                  minHeight: 200,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Spin tip="Đang tải ảnh..." />
              </div>
            ) : images.length ? (
              <>
                <Row gutter={[16, 16]}>
                  {images.map((image) => (
                    <Col xs={24} sm={12} md={8} lg={6} key={image.id}>
                      <Card
                        hoverable
                        cover={
                          <Image
                            alt={`Screenshot ${image.id}`}
                            src={image.imageUrl}
                            preview={false}
                            style={{ height: 150, objectFit: "cover" }}
                            fallback="https://via.placeholder.com/320x200?text=Error"
                          />
                        }
                        actions={[
                          <Button
                            key="view"
                            type="text"
                            icon={<EyeOutlined />}
                            onClick={() => handleViewDetail(image)}
                            size="small"
                          >
                            Xem
                          </Button>,
                          <Button
                            key="download"
                            type="text"
                            icon={<DownloadOutlined />}
                            onClick={() => window.open(image.imageUrl, "_blank")}
                            size="small"
                          >
                            Tải
                          </Button>,
                        ]}
                        size="small"
                      >
                        <Card.Meta
                          title={`Ảnh #${image.id}`}
                          description={new Date(image.createdAt).toLocaleString("vi-VN")}
                        />
                      </Card>
                    </Col>
                  ))}
                </Row>
                {screenshotCount > SCREENSHOT_PAGE_SIZE && (
                  <div style={{ marginTop: 16, textAlign: "center" }}>
                    <Pagination
                      current={screenshotPage}
                      total={screenshotCount}
                      pageSize={SCREENSHOT_PAGE_SIZE}
                      onChange={setScreenshotPage}
                      showSizeChanger={false}
                    />
                  </div>
                )}
              </>
            ) : (
              <Empty description="Chưa có ảnh chụp cho Attempt này" />
            )}
          </Card>
        </Col>
      </Row>

      {/* Detail Modal */}
      <Modal
        title="Chi tiết Ảnh chụp"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button
            key="download"
            icon={<DownloadOutlined />}
            onClick={() => selectedImage && window.open(selectedImage.imageUrl, "_blank")}
          >
            Tải xuống
          </Button>,
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            Đóng
          </Button>,
        ]}
        width={900}
      >
        {selectedImage && (
          <div>
            <div style={{ marginBottom: 16, textAlign: "center" }}>
              <Image
                src={selectedImage.imageUrl}
                alt={`Screenshot ${selectedImage.id}`}
                style={{ maxWidth: "100%" }}
                fallback="https://via.placeholder.com/800x600?text=Error"
              />
            </div>

            <Descriptions bordered column={2}>
              <Descriptions.Item label="ID">{selectedImage.id}</Descriptions.Item>
              <Descriptions.Item label="Attempt ID">
                {selectedImage.attemptId}
              </Descriptions.Item>
              <Descriptions.Item label="Thời gian chụp">
                {new Date(selectedImage.createdAt).toLocaleString("vi-VN")}
              </Descriptions.Item>
              <Descriptions.Item label="Kích thước">
                {selectedImage.fileSize ?? "Không rõ"}
              </Descriptions.Item>
            </Descriptions>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ScreenCaptures;
