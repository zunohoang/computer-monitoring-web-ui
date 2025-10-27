import React, { useEffect, useMemo, useRef, useState } from "react";
import { Empty, Popover } from "antd";
import type { Process, AuditLog, ProcessBlacklist } from "../../types";

const BUCKET_SIZE_MS = 30_000;
const LABEL_WIDTH_PX = 192;
const MIN_TRACK_WIDTH_PX = 480;
const CELL_WIDTH_PX = 120;
const TRACK_HEIGHT_PX = 28;
const BAR_HEIGHT_PX = 8;

type AuditTimelineProps = {
  processes: Process[];
  logs: AuditLog[];
  blacklist: ProcessBlacklist[];
  startTime?: string;
  endTime?: string;
};

type NormalizedProcess = {
  data: Process;
  startTs: number;
  endTs: number;
};

type NormalizedLog = AuditLog & { timestamp: number };

type TimelineRow = {
  key: string;
  label: React.ReactNode;
  start: number;
  end: number;
  logs: NormalizedLog[];
  isBlacklisted: boolean;
  hasBar: boolean;
  process?: NormalizedProcess;
};

type SelectionState = {
  rowKey: string;
  leftPercent: number;
  timestamp: number;
  log: NormalizedLog | null;
};

const toTimestamp = (value?: string) => {
  if (!value) {
    return undefined;
  }
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? undefined : parsed;
};

const formatTime = (value: number) =>
  new Date(value).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

const AuditTimeline: React.FC<AuditTimelineProps> = ({
  processes,
  logs,
  blacklist,
  startTime,
  endTime,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<SelectionState | null>(null);

  const blacklistSet = useMemo(() => {
    return new Set(blacklist.map((item) => item.name.trim().toLowerCase()));
  }, [blacklist]);

  const timelineRange = useMemo(() => {
    const timestamps: number[] = [];
    const explicitStart = toTimestamp(startTime);
    const explicitEnd = toTimestamp(endTime);

    processes.forEach((process) => {
      const start = toTimestamp(process.start_time);
      if (start) {
        timestamps.push(start);
      }
      const endTs = toTimestamp(process.end_time);
      if (endTs) {
        timestamps.push(endTs);
      }
    });

    logs.forEach((log) => {
      const ts = toTimestamp(log.created_at);
      if (ts) {
        timestamps.push(ts);
      }
    });

    if (explicitStart) {
      timestamps.push(explicitStart);
    }
    if (explicitEnd) {
      timestamps.push(explicitEnd);
    }

    if (!timestamps.length) {
      const now = Date.now();
      return { start: now - 60_000, end: now };
    }

    const computedStart = Math.min(...timestamps);
    const computedEnd = Math.max(...timestamps);
    const safeEnd =
      computedEnd === computedStart ? computedStart + 60_000 : computedEnd;

    return {
      start: explicitStart ?? computedStart,
      end: explicitEnd ?? safeEnd,
    };
  }, [processes, logs, startTime, endTime]);

  const normalizedProcesses = useMemo<NormalizedProcess[]>(() => {
    const rangeStart = timelineRange.start;
    const rangeEnd = timelineRange.end;

    return processes.map((process) => {
      const startTs = toTimestamp(process.start_time) ?? rangeStart;
      const rawEnd = process.end_time ? toTimestamp(process.end_time) : undefined;
      const endTs = rawEnd && rawEnd > startTs ? rawEnd : rangeEnd;

      return {
        data: process,
        startTs,
        endTs: Math.max(endTs, startTs + 1),
      };
    });
  }, [processes, timelineRange]);

  const normalizedLogs = useMemo<NormalizedLog[]>(() => {
    return logs.map((log) => ({
      ...log,
      timestamp: toTimestamp(log.created_at) ?? timelineRange.start,
    }));
  }, [logs, timelineRange]);

  const groupedLogs = useMemo(() => {
    const map = new Map<number, NormalizedLog[]>();
    normalizedLogs.forEach((log) => {
      const key = log.process_id ?? 0;
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(log);
    });

    map.forEach((entries) => entries.sort((a, b) => a.timestamp - b.timestamp));

    return map;
  }, [normalizedLogs]);

  const bucketSummary = useMemo(() => {
    const alignedStart =
      Math.floor(timelineRange.start / BUCKET_SIZE_MS) * BUCKET_SIZE_MS;
    const alignedEndCandidate =
      Math.ceil(timelineRange.end / BUCKET_SIZE_MS) * BUCKET_SIZE_MS;
    const safeAlignedEnd = Math.max(
      alignedEndCandidate,
      alignedStart + BUCKET_SIZE_MS
    );

    const buckets: Array<{ start: number; end: number }> = [];
    let previousSignature = "";

    for (
      let pointer = alignedStart;
      pointer < safeAlignedEnd;
      pointer += BUCKET_SIZE_MS
    ) {
      const bucketStart = pointer;
      const bucketEnd = Math.min(pointer + BUCKET_SIZE_MS, safeAlignedEnd);

      const activeProcesses = normalizedProcesses
        .filter(
          (process) =>
            process.startTs < bucketEnd && process.endTs > bucketStart
        )
        .map((process) => process.data.id)
        .sort((a, b) => a - b);

      const signature = activeProcesses.length
        ? activeProcesses.join(",")
        : "none";

      const hasLog = normalizedLogs.some(
        (log) => log.timestamp >= bucketStart && log.timestamp < bucketEnd
      );

      const hasProcessChange = normalizedProcesses.some((process) => {
        const startChange =
          process.startTs >= bucketStart && process.startTs < bucketEnd;
        const endChange =
          !!process.data.end_time &&
          process.endTs > bucketStart &&
          process.endTs <= bucketEnd;
        return startChange || endChange;
      });

      const shouldInclude =
        buckets.length === 0 ||
        bucketEnd >= safeAlignedEnd ||
        hasLog ||
        hasProcessChange ||
        signature !== previousSignature;

      if (shouldInclude) {
        buckets.push({ start: bucketStart, end: bucketEnd });
        previousSignature = signature;
      }
    }

    return {
      start: alignedStart,
      end: safeAlignedEnd,
      buckets,
    };
  }, [normalizedProcesses, normalizedLogs, timelineRange]);

  const rows: TimelineRow[] = useMemo(() => {
    const sorted = normalizedProcesses.slice().sort((a, b) => {
      const aRunning = a.data.status === "running";
      const bRunning = b.data.status === "running";
      if (aRunning !== bRunning) {
        return aRunning ? -1 : 1;
      }
      if (a.startTs !== b.startTs) {
        return b.startTs - a.startTs;
      }
      return a.data.name.localeCompare(b.data.name);
    });

    const processRows: TimelineRow[] = sorted.map((process) => ({
      key: `process-${process.data.id}`,
      label: (
        <div className="flex flex-col gap-1 text-sm text-gray-600">
          <span className="font-semibold text-gray-900">
            {process.data.name}
          </span>
          <span className="text-xs text-gray-400">
            PID {process.data.pid}
          </span>
        </div>
      ),
      start: process.startTs,
      end: process.endTs,
      logs: groupedLogs.get(process.data.id) ?? [],
      isBlacklisted: blacklistSet.has(process.data.name.trim().toLowerCase()),
      hasBar: true,
      process,
    }));

    const systemLogs = groupedLogs.get(0) ?? [];
    if (systemLogs.length > 0) {
      const lastBucket =
        bucketSummary.buckets[bucketSummary.buckets.length - 1];
      return [
        ...processRows,
        {
          key: "system",
          label: (
            <div className="flex flex-col gap-1 text-sm text-gray-600">
              <span className="font-semibold text-gray-900">Hoạt động hệ thống</span>
              <span className="text-xs text-gray-400">
                Đăng nhập / hoạt động chung
              </span>
            </div>
          ),
          start: bucketSummary.start,
          end: lastBucket ? lastBucket.end : bucketSummary.end,
          logs: systemLogs,
          isBlacklisted: false,
          hasBar: false,
        },
      ];
    }

    return processRows;
  }, [normalizedProcesses, groupedLogs, blacklistSet, bucketSummary]);

  const buckets = bucketSummary.buckets;
  const bucketCount = buckets.length;
  const effectiveBucketCount = Math.max(bucketCount, 1);
  const trackWidthPx = Math.max(
    effectiveBucketCount * CELL_WIDTH_PX,
    MIN_TRACK_WIDTH_PX
  );
  const totalWidthPx = trackWidthPx + LABEL_WIDTH_PX;

  const positionFor = (timestamp: number) => {
    if (!bucketCount) {
      return 0;
    }

    if (timestamp <= buckets[0].start) {
      return 0;
    }

    const lastBucket = buckets[bucketCount - 1];
    if (timestamp >= lastBucket.end) {
      return 100;
    }

    for (let index = 0; index < bucketCount; index += 1) {
      const bucket = buckets[index];
      if (timestamp < bucket.end || index === bucketCount - 1) {
        const span = Math.max(bucket.end - bucket.start, 1);
        const clamped =
          Math.min(bucket.end, Math.max(timestamp, bucket.start)) -
          bucket.start;
        const offset = clamped / span;
        const relative = (index + offset) / bucketCount;
        return Math.min(100, Math.max(0, relative * 100));
      }
    }

    return 100;
  };

  const handleTrackClick = (row: TimelineRow, event: React.MouseEvent<HTMLDivElement>) => {
    if (!bucketCount) {
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const percent = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
    const bucketFloat = percent * bucketCount;
    const bucketIndex = Math.min(bucketCount - 1, Math.floor(bucketFloat));
    const bucket = buckets[bucketIndex];
    const bucketOffset = bucketFloat - bucketIndex;
    const bucketSpan = Math.max(bucket.end - bucket.start, 1);
    const timestamp = bucket.start + bucketOffset * bucketSpan;

    const nearestLog = row.logs.reduce<NormalizedLog | null>((closest, log) => {
      if (!closest) {
        return log;
      }
      return Math.abs(log.timestamp - timestamp) < Math.abs(closest.timestamp - timestamp)
        ? log
        : closest;
    }, null);

    setSelection({
      rowKey: row.key,
      leftPercent: percent * 100,
      timestamp,
      log: nearestLog,
    });
  };

  const renderSelectionContent = (row: TimelineRow, state: SelectionState) => {
    const process = row.process;
    const log = state.log;

    return (
      <div className="flex flex-col gap-2 text-sm text-gray-700">
        <div>
          <span className="font-semibold text-gray-900">
            {process ? process.data.name : "Hoạt động hệ thống"}
          </span>
          {process ? (
            <span className="ml-2 text-xs text-gray-400">PID {process.data.pid}</span>
          ) : null}
        </div>
        <div>
          Thời điểm: <span className="font-medium text-gray-900">{formatTime(state.timestamp)}</span>
        </div>
        {process ? (
          <>
            <div>
              Trạng thái: {
                <span className="font-medium text-gray-900">
                  {process.data.status === "running" ? "Đang chạy" : "Đã dừng"}
                </span>
              }
            </div>
            <div>Bắt đầu: {formatTime(process.startTs)}</div>
            <div>
              Kết thúc: {
                process.data.end_time ? formatTime(process.endTs) : "Đang chạy"
              }
            </div>
          </>
        ) : (
          <div>Thông tin hệ thống</div>
        )}
        {log ? (
          <div>
            Sự kiện gần nhất: <span className="font-medium">{log.details}</span>
            <div className="text-xs text-gray-500">{formatTime(log.timestamp)}</div>
          </div>
        ) : (
          <div>Không có sự kiện nào được ghi nhận tại thời điểm này.</div>
        )}
      </div>
    );
  };

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (container) {
      container.scrollLeft = container.scrollWidth;
    }
  }, [totalWidthPx, bucketSummary, rows]);

  const handlePopoverOpenChange = (open: boolean) => {
    if (!open) {
      setSelection(null);
    }
  };

  if (!rows.length) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex justify-center py-8">
          <Empty
            description="Chưa có dữ liệu hoạt động để hiển thị"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div ref={scrollContainerRef} className="overflow-x-auto">
        <div style={{ width: `${totalWidthPx}px` }}>
          <div className="flex items-center">
            <div style={{ width: `${LABEL_WIDTH_PX}px` }} />
            <div
              className="grid items-center gap-0 rounded-lg border border-gray-200 bg-white text-[11px] font-medium text-gray-600"
              style={{
                width: `${trackWidthPx}px`,
                gridTemplateColumns: `repeat(${bucketCount || 1}, minmax(${CELL_WIDTH_PX}px, 1fr))`,
              }}
            >
              {buckets.map((bucket, index) => (
                <div
                  key={`axis-${bucket.start}-${index}`}
                  className="flex flex-col items-center justify-center border-l border-gray-100 py-1 first:border-l-0"
                >
                  <span>{formatTime(bucket.start)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {rows.map((row) => {
              const barStart = positionFor(row.start);
              const barEnd = positionFor(row.end);
              const width = Math.max(barEnd - barStart, 0.75);

              return (
                <div className="flex items-center gap-4" key={row.key}>
                  <div className="flex w-48 min-w-[12rem] items-center">
                    {row.label}
                  </div>
                  <div
                    className="relative flex items-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 shadow-sm"
                    style={{
                      width: `${trackWidthPx}px`,
                      height: `${TRACK_HEIGHT_PX}px`,
                    }}
                    onClick={(event) => handleTrackClick(row, event)}
                  >
                    {buckets.map((bucket, index) => {
                      if (index === 0) {
                        return null;
                      }
                      const left = positionFor(bucket.start);
                      return (
                        <div
                          key={`line-${bucket.start}-${index}`}
                          className="absolute top-0 h-full border-l border-dashed border-slate-300"
                          style={{ left: `${left}%` }}
                        />
                      );
                    })}

                    {row.hasBar && (
                      <div
                        className={`absolute rounded-full ${
                          row.isBlacklisted
                            ? "bg-gradient-to-r from-red-200 via-red-300 to-red-500 ring-2 ring-red-300"
                            : "bg-gradient-to-r from-blue-200 via-blue-300 to-blue-500"
                        }`}
                        style={{
                          top: `calc(50% - ${BAR_HEIGHT_PX / 2}px)`,
                          height: `${BAR_HEIGHT_PX}px`,
                          left: `${barStart}%`,
                          width: `${Math.min(width, 100 - barStart)}%`,
                        }}
                      />
                    )}

                    {selection?.rowKey === row.key && (
                      <Popover
                        open
                        content={renderSelectionContent(row, selection)}
                        style={{ maxWidth: 320 }}
                        placement="top"
                        trigger="click"
                        onOpenChange={handlePopoverOpenChange}
                      >
                        <div
                          className="absolute top-0 flex h-full items-stretch"
                          style={{
                            left: `${selection.leftPercent}%`,
                            transform: "translateX(-1px)",
                          }}
                        >
                          <div className="w-[2px] bg-indigo-500" />
                        </div>
                      </Popover>
                    )}
                  </div>  
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuditTimeline;
