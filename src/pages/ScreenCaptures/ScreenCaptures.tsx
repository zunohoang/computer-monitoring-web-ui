import React, { useState } from "react";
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
  InputNumber,
  Spin,
  Empty,
} from "antd";
import {
  EyeOutlined,
  DownloadOutlined,
  PictureOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { fetchAttemptScreenshots } from "../../services/uploadService";
import type { ScreenshotInfo } from "../../types";

const ScreenCaptures: React.FC = () => {
  const [selectedImage, setSelectedImage] = useState<ScreenshotInfo | null>(
    null
  );
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [attemptId, setAttemptId] = useState<number | undefined>();
  const [submittedAttemptId, setSubmittedAttemptId] = useState<
    number | undefined
  >(undefined);

  const screenshotsQuery = useQuery({
    queryKey: ["screenshots", submittedAttemptId],
    queryFn: () =>
      fetchAttemptScreenshots(submittedAttemptId as number, 1, 24),
    enabled: Boolean(submittedAttemptId),
  });

  const handleViewDetail = (image: ScreenshotInfo) => {
    setSelectedImage(image);
    setDetailModalVisible(true);
  };

  const images = screenshotsQuery.data?.screenshots ?? [];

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
        <Space>
          <InputNumber
            placeholder="Nhập Attempt ID"
            min={1}
            value={attemptId}
            onChange={(value) => setAttemptId(value ?? undefined)}
          />
          <Button
            type="primary"
            icon={<PictureOutlined />}
            disabled={!attemptId}
            onClick={() => setSubmittedAttemptId(attemptId)}
          >
            Tải ảnh
          </Button>
        </Space>
      </div>

      <Card size="small" style={{ marginBottom: 16 }}>
        <Space>
          <Tag color="blue" icon={<PictureOutlined />}>
            Tổng: {screenshotsQuery.data?.totalCount ?? 0}
          </Tag>
          {submittedAttemptId && (
            <Tag>Attempt: {submittedAttemptId}</Tag>
          )}
        </Space>
      </Card>

      {screenshotsQuery.isLoading ? (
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
      ) : submittedAttemptId ? (
        images.length ? (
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
                      style={{ height: 200, objectFit: "cover" }}
                    />
                  }
                  actions={[
                    <Button
                      type="text"
                      icon={<EyeOutlined />}
                      onClick={() => handleViewDetail(image)}
                    >
                      Xem
                    </Button>,
                    <Button
                      type="text"
                      icon={<DownloadOutlined />}
                      onClick={() => window.open(image.imageUrl, "_blank")}
                    >
                      Tải
                    </Button>,
                  ]}
                >
                  <Card.Meta
                    title={`Ảnh #${image.id}`}
                    description={new Date(image.createdAt).toLocaleString(
                      "vi-VN"
                    )}
                  />
                </Card>
              </Col>
            ))}
          </Row>
        ) : (
          <Empty description="Chưa có ảnh chụp cho Attempt này" />
        )
      ) : (
        <Empty description="Nhập Attempt ID để xem ảnh chụp" />
      )}

      <Modal
        title="Chi tiết Ảnh chụp"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button
            key="download"
            icon={<DownloadOutlined />}
            onClick={() => selectedImage && window.open(selectedImage.imageUrl)}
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
              />
            </div>

            <Descriptions bordered column={2}>
              <Descriptions.Item label="ID">
                {selectedImage.id}
              </Descriptions.Item>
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
