import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Tag,
  Card,
  Row,
  Col,
  Select,
  Empty,
  Spin,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  EyeOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { fetchContests } from "../../services/contestService";
import { fetchAttemptsByContest } from "../../services/attemptService";
import { fetchViolations } from "../../services/violationService";
import type { Attempt } from "../../types";

const Attempts: React.FC = () => {
  const navigate = useNavigate();
  const { data: contests } = useQuery({
    queryKey: ["contests"],
    queryFn: fetchContests,
  });
  const [selectedContest, setSelectedContest] = React.useState<number | null>(
    null
  );

  React.useEffect(() => {
    if (!contests || !contests.length) return;
    if (!selectedContest) {
      setSelectedContest(contests[0].id);
    }
  }, [contests, selectedContest]);

  const attemptsQuery = useQuery({
    queryKey: ["attempts", "contest", selectedContest],
    queryFn: () => fetchAttemptsByContest(selectedContest!),
    enabled: Boolean(selectedContest),
  });

  const violationsQuery = useQuery({
    queryKey: ["violations"],
    queryFn: fetchViolations,
  });

  const violationMap = React.useMemo(() => {
    const map = new Map<number, number>();
    violationsQuery.data?.forEach((violation) => {
      const count = map.get(violation.attemptId) ?? 0;
      map.set(violation.attemptId, count + 1);
    });
    return map;
  }, [violationsQuery.data]);

  const contestMap = React.useMemo(() => {
    const map = new Map<number, string>();
    contests?.forEach((contest) => map.set(contest.id, contest.name));
    return map;
  }, [contests]);

  const columns: ColumnsType<Attempt> = [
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
      width: 100,
    },
    {
      title: "Họ tên",
      dataIndex: "fullName",
      key: "fullName",
      ellipsis: true,
      render: (value?: string) => value || "N/A",
    },
    {
      title: "Cuộc thi",
      dataIndex: "contestId",
      key: "contest",
      width: 200,
      ellipsis: true,
      render: (contestId: number) => contestMap.get(contestId) || `#${contestId}`,
    },
    {
      title: "Phòng thi",
      dataIndex: "roomAccessCode",
      key: "room",
      width: 120,
      render: (roomCode?: string) => roomCode || "N/A",
    },
    {
      title: "Vị trí",
      dataIndex: "location",
      key: "location",
      width: 120,
      render: (value?: string) => value || "-",
    },
    {
      title: "Vi phạm",
      key: "violations",
      width: 100,
      render: (_, record) => {
        const count = violationMap.get(record.id) ?? 0;
        return (
          <Tag
            color={count > 0 ? "red" : "green"}
            icon={count > 0 ? <WarningOutlined /> : <CheckCircleOutlined />}
          >
            {count}
          </Tag>
        );
      },
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 150,
      render: (status?: string) => {
        const config: Record<
          string,
          { color: string; text: string; icon: React.ReactNode }
        > = {
          active: {
            color: "green",
            text: "Đang thi",
            icon: <ClockCircleOutlined />,
          },
          completed: {
            color: "blue",
            text: "Hoàn thành",
            icon: <CheckCircleOutlined />,
          },
          pending: {
            color: "orange",
            text: "Chờ",
            icon: <ClockCircleOutlined />,
          },
        };
        const fallback = {
          color: "default",
          text: status || "Không xác định",
          icon: undefined,
        };
        const { color, text, icon } = config[status ?? ""] ?? fallback;
        return (
          <Tag color={color} icon={icon}>
            {text}
          </Tag>
        );
      },
    },
    {
      title: "Thao tác",
      key: "action",
      width: 120,
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/attempts/${record.id}`)}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  const attempts = attemptsQuery.data ?? [];

  const activeAttempts = attempts.filter((a) => a.status === "active");
  const completedAttempts = attempts.filter((a) => a.status === "completed");
  const totalViolations = attempts.reduce(
    (sum, attempt) => sum + (violationMap.get(attempt.id) ?? 0),
    0
  );

  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Giám sát Thí sinh</h1>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={8}>
          <Card>
            <div style={{ fontSize: 12, color: "#888" }}>Chọn cuộc thi</div>
            <Select
              showSearch
              style={{ width: "100%", marginTop: 8 }}
              placeholder="Chọn cuộc thi"
              value={selectedContest ?? undefined}
              onChange={setSelectedContest}
              options={contests?.map((contest) => ({
                label: contest.name,
                value: contest.id,
              }))}
              filterOption={(input, option) =>
                (option?.label as string)
                  ?.toLowerCase()
                  ?.includes(input.toLowerCase())
              }
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={16}>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={8}>
              <Card>
                <div style={{ textAlign: "center" }}>
                  <h3>Đang thi</h3>
                  <div
                    style={{ fontSize: 32, fontWeight: "bold", color: "#52c41a" }}
                  >
                    {activeAttempts.length}
                  </div>
                </div>
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card>
                <div style={{ textAlign: "center" }}>
                  <h3>Hoàn thành</h3>
                  <div
                    style={{ fontSize: 32, fontWeight: "bold", color: "#1890ff" }}
                  >
                    {completedAttempts.length}
                  </div>
                </div>
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card>
                <div style={{ textAlign: "center" }}>
                  <h3>Tổng vi phạm</h3>
                  <div
                    style={{ fontSize: 32, fontWeight: "bold", color: "#ff4d4f" }}
                  >
                    {totalViolations}
                  </div>
                </div>
              </Card>
            </Col>
          </Row>
        </Col>
      </Row>

      <Card>
        {attemptsQuery.isLoading ? (
          <div
            style={{
              minHeight: 160,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Spin tip="Đang tải danh sách thí sinh..." />
          </div>
        ) : attempts.length ? (
          <Table
            columns={columns}
            dataSource={attempts}
            rowKey="id"
            pagination={{ pageSize: 10 }}
            scroll={{ x: 1000 }}
          />
        ) : (
          <Empty description="Chưa có thí sinh cho cuộc thi này" />
        )}
      </Card>
    </div>
  );
};

export default Attempts;
