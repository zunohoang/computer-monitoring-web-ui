import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Row, Col, Card, Statistic, Table, Tag, Skeleton, Alert } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  TrophyOutlined,
  ApartmentOutlined,
  UserOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import { fetchDashboardStatistics, fetchContestStatistics } from "../../services/statisticsService";
import { fetchContests } from "../../services/contestService";
import type { Contest } from "../../types";

const Dashboard: React.FC = () => {
  const {
    data: dashboardStats,
    isLoading: isDashboardLoading,
    error: dashboardError,
  } = useQuery({
    queryKey: ["statistics", "dashboard"],
    queryFn: fetchDashboardStatistics,
  });

  const {
    data: contestStats,
    isLoading: isContestStatsLoading,
    error: contestStatsError,
  } = useQuery({
    queryKey: ["statistics", "contest"],
    queryFn: fetchContestStatistics,
  });

  const {
    data: contests,
    isLoading: isContestsLoading,
    error: contestsError,
  } = useQuery({
    queryKey: ["contests"],
    queryFn: fetchContests,
  });

  const highlightedContests = useMemo(() => {
    if (!contests?.length) return [];
    return contests
      .slice()
      .sort((a, b) => {
        const aTime = new Date(a.startTime ?? 0).getTime();
        const bTime = new Date(b.startTime ?? 0).getTime();
        return aTime - bTime;
      })
      .slice(0, 5);
  }, [contests]);

  const contestColumns: ColumnsType<Contest> = [
    {
      title: "Tên cuộc thi",
      dataIndex: "name",
      key: "name",
      ellipsis: true,
    },
    {
      title: "Thời gian bắt đầu",
      dataIndex: "startTime",
      key: "startTime",
      render: (value?: string) =>
        value ? new Date(value).toLocaleString("vi-VN") : "Chưa cập nhật",
    },
    {
      title: "Thời gian kết thúc",
      dataIndex: "endTime",
      key: "endTime",
      render: (value?: string) =>
        value ? new Date(value).toLocaleString("vi-VN") : "Chưa cập nhật",
    },
    {
      title: "Trạng thái",
      key: "status",
      render: (_, record) => {
        const now = Date.now();
        const start = record.startTime ? new Date(record.startTime).getTime() : 0;
        const end = record.endTime ? new Date(record.endTime).getTime() : 0;

        let color = "default";
        let label = "Chưa có lịch";

        if (start && end) {
          if (now < start) {
            color = "blue";
            label = "Sắp diễn ra";
          } else if (now > end) {
            color = "default";
            label = "Đã kết thúc";
          } else {
            color = "green";
            label = "Đang diễn ra";
          }
        }

        return <Tag color={color}>{label}</Tag>;
      },
    },
  ];

  const anyError = dashboardError || contestStatsError || contestsError;

  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Dashboard</h1>

      {anyError && (
        <Alert
          type="error"
          message="Không thể tải dữ liệu realtime"
          description={anyError.message}
          style={{ marginBottom: 16 }}
          showIcon
        />
      )}

      <Skeleton
        active
        loading={isDashboardLoading || isContestStatsLoading}
        paragraph={false}
      >
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Cuộc thi đang diễn ra"
                value={dashboardStats?.onGoingContestsQty ?? 0}
                prefix={<TrophyOutlined />}
                valueStyle={{ color: "#3f8600" }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Phòng đang mở"
                value={dashboardStats?.openingRoomsQty ?? 0}
                prefix={<ApartmentOutlined />}
                valueStyle={{ color: "#1890ff" }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Thí sinh đang thi"
                value={dashboardStats?.performingParticipantsQty ?? 0}
                prefix={<UserOutlined />}
                suffix={
                  contestStats
                    ? `/ ${contestStats.totalContests} cuộc thi`
                    : undefined
                }
                valueStyle={{ color: "#faad14" }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Chờ duyệt"
                value={dashboardStats?.pendingParticipantsQty ?? 0}
                prefix={<ClockCircleOutlined />}
                valueStyle={{ color: "#cf1322" }}
              />
            </Card>
          </Col>
        </Row>
      </Skeleton>

      <Card title="Cuộc thi nổi bật" style={{ marginTop: 24 }}>
        <Table
          loading={isContestsLoading}
          columns={contestColumns}
          dataSource={highlightedContests}
          rowKey="id"
          pagination={false}
          scroll={{ x: 800 }}
          locale={{
            emptyText: "Chưa có dữ liệu cuộc thi",
          }}
        />
      </Card>
    </div>
  );
};

export default Dashboard;
