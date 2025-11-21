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
  Input,
  Space,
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
import { searchAttempts } from "../../services/attemptService";
import type { Attempt, PaginatedResult } from "../../types";

const Attempts: React.FC = () => {
  const navigate = useNavigate();
  const PAGE_SIZE = 10;
  const { data: contests } = useQuery({
    queryKey: ["contests"],
    queryFn: fetchContests,
  });
  const [selectedContest, setSelectedContest] = React.useState<number | null>(
    null
  );
  const [page, setPage] = React.useState(1);
  const [statusFilter, setStatusFilter] = React.useState<string | undefined>();
  const [searchValue, setSearchValue] = React.useState("");
  const [keyword, setKeyword] = React.useState("");

  React.useEffect(() => {
    if (!contests || !contests.length) return;
    if (!selectedContest) {
      setSelectedContest(contests[0].id);
    }
  }, [contests, selectedContest]);

  const attemptsQuery = useQuery<PaginatedResult<Attempt>>({
    queryKey: [
      "attempts",
      {
        contest: selectedContest,
        page,
        statusFilter,
        keyword,
      },
    ],
    queryFn: () =>
      searchAttempts({
        page,
        pageSize: PAGE_SIZE,
        contestId: selectedContest ?? undefined,
        status: statusFilter,
        keyword: keyword || undefined,
      }),
    enabled: Boolean(selectedContest),
    placeholderData: (previousData) => previousData,
  });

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
        const count = record.violationCount ?? 0;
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
          started: {
            color: "green",
            text: "Đang thi",
            icon: <ClockCircleOutlined />,
          },
          completed: {
            color: "blue",
            text: "Hoàn thành",
            icon: <CheckCircleOutlined />,
          },
          ended: {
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

  const attemptResult = attemptsQuery.data;
  const attemptRows = attemptResult?.data ?? [];
  const statusSummary = (attemptResult?.summary as { status?: Record<string, number> } | undefined)?.status;
  const runningCount =
    statusSummary?.started ??
    statusSummary?.active ??
    0;
  const completedCount =
    statusSummary?.ended ??
    statusSummary?.completed ??
    0;
  const totalViolations =
    (attemptResult?.summary as { totalViolations?: number } | undefined)?.totalViolations ??
    0;

  const handleContestChange = (value: number) => {
    setSelectedContest(value);
    setPage(1);
  };

  const handleStatusChange = (value: string | undefined) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleSearch = (value: string) => {
    setKeyword(value.trim());
    setPage(1);
  };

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
              onChange={handleContestChange}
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
                    {runningCount}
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
                    {completedCount}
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

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            allowClear
            placeholder="Trạng thái thí sinh"
            style={{ width: 200 }}
            value={statusFilter}
            onChange={handleStatusChange}
            options={[
              { label: "Đang thi", value: "started" },
              { label: "Hoàn thành", value: "ended" },
              { label: "Chờ", value: "pending" },
            ]}
          />
          <Input.Search
            allowClear
            placeholder="Tìm theo tên, IP, phòng"
            style={{ width: 260 }}
            value={searchValue}
            onChange={(event) => {
              const nextValue = event.target.value;
              setSearchValue(nextValue);
              if (!nextValue) {
                handleSearch("");
              }
            }}
            onSearch={(value) => {
              setSearchValue(value);
              handleSearch(value);
            }}
          />
        </Space>
      </Card>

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
        ) : attemptRows.length ? (
          <Table
            columns={columns}
            dataSource={attemptRows}
            rowKey="id"
            pagination={{
              current: page,
              pageSize: PAGE_SIZE,
              total: attemptResult?.total ?? 0,
              onChange: (nextPage) => setPage(nextPage),
              showSizeChanger: false,
            }}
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
