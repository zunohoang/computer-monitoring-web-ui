import { useMemo, useCallback } from "react";
import type { ReactNode } from "react";
import type { Process, AuditLog, ProcessBlacklist } from "../../types";

const BUCKET_SIZE_MS = 30_000;
const SYSTEM_LOG_KEY = "system";

type Bucket = { start: number; end: number };

export type BucketSummary = {
  start: number;
  end: number;
  buckets: Bucket[];
};

export type NormalizedProcess = {
  data: Process;
  startTs: number;
  endTs: number;
};

export type NormalizedLog = AuditLog & { timestamp: number };

export type TimelineRow = {
  key: string;
  label: ReactNode;
  start: number;
  end: number;
  segments: Array<{ start: number; end: number }>;
  logs: NormalizedLog[];
  isBlacklisted: boolean;
  hasBar: boolean;
  process?: NormalizedProcess;
};

export type SelectionState = {
  rowKey: string;
  leftPercent: number;
  timestamp: number;
  log: NormalizedLog | null;
};

type AuditTimelineDataInput = {
  processes: Process[];
  logs: AuditLog[];
  blacklist: ProcessBlacklist[];
  startTime?: string;
  endTime?: string;
};

const getProcessGroupKey = (process: Process) =>
  `${process.pid}:${process.name.trim().toLowerCase()}`;

export const toTimestamp = (value?: string) => {
  if (!value) {
    return undefined;
  }
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? undefined : parsed;
};

export const formatTime = (value: number) =>
  new Date(value).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

export const useAuditTimelineData = ({
  processes,
  logs,
  blacklist,
  startTime,
  endTime,
}: AuditTimelineDataInput) => {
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
    const safeEnd = computedEnd === computedStart ? computedStart + 60_000 : computedEnd;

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

  const processIdToGroupKey = useMemo(() => {
    const map = new Map<number, string>();
    processes.forEach((process) => {
      map.set(process.id, getProcessGroupKey(process));
    });
    return map;
  }, [processes]);

  const normalizedLogs = useMemo<NormalizedLog[]>(() => {
    return logs.map((log) => ({
      ...log,
      timestamp: toTimestamp(log.created_at) ?? timelineRange.start,
    }));
  }, [logs, timelineRange]);

  const groupedLogs = useMemo(() => {
    const map = new Map<string, NormalizedLog[]>();
    normalizedLogs.forEach((log) => {
      const key =
        log.process_id && processIdToGroupKey.has(log.process_id)
          ? processIdToGroupKey.get(log.process_id)!
          : SYSTEM_LOG_KEY;
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(log);
    });

    map.forEach((entries) => entries.sort((a, b) => a.timestamp - b.timestamp));

    return map;
  }, [normalizedLogs, processIdToGroupKey]);

  const bucketSummary = useMemo<BucketSummary>(() => {
    const alignedStart = Math.floor(timelineRange.start / BUCKET_SIZE_MS) * BUCKET_SIZE_MS;
    const alignedEndCandidate = Math.ceil(timelineRange.end / BUCKET_SIZE_MS) * BUCKET_SIZE_MS;
    const safeAlignedEnd = Math.max(
      alignedEndCandidate,
      alignedStart + BUCKET_SIZE_MS
    );

    const buckets: Bucket[] = [];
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
            process.startTs <= bucketStart && process.endTs >= bucketEnd
        )
        .map((process) => getProcessGroupKey(process.data))
        .sort()
        .join(",");
      const signature = `${activeProcesses}|${bucketEnd - bucketStart}`;
      if (signature !== previousSignature) {
        buckets.push({ start: bucketStart, end: bucketEnd });
        previousSignature = signature;
      } else {
        const lastBucket = buckets[buckets.length - 1];
        lastBucket.end = bucketEnd;
        previousSignature = signature;
      }
    }

    return {
      start: alignedStart,
      end: safeAlignedEnd,
      buckets,
    };
  }, [normalizedProcesses, timelineRange]);

  const rows = useMemo<TimelineRow[]>(() => {
    const processGroups = new Map<string, NormalizedProcess[]>();

    normalizedProcesses.forEach((process) => {
      const groupKey = getProcessGroupKey(process.data);
      if (!processGroups.has(groupKey)) {
        processGroups.set(groupKey, []);
      }
      processGroups.get(groupKey)!.push(process);
    });

    const enrichedRows = Array.from(processGroups.entries()).map(
      ([groupKey, entries]) => {
        const rawSegments = entries
          .map((entry) => ({
            start: entry.startTs,
            end: entry.endTs,
          }))
          .sort((a, b) => a.start - b.start);

        const mergedSegments: Array<{ start: number; end: number }> = [];
        rawSegments.forEach((segment) => {
          const last = mergedSegments[mergedSegments.length - 1];
          if (!last || segment.start > last.end) {
            mergedSegments.push({ ...segment });
          } else {
            last.end = Math.max(last.end, segment.end);
          }
        });

        const segments =
          mergedSegments.length > 0 ? mergedSegments : rawSegments;
        const earliestStart =
          segments.length > 0 ? segments[0].start : entries[0].startTs;
        const latestEnd = segments.reduce(
          (acc, segment) => Math.max(acc, segment.end),
          earliestStart
        );
        const latestSegmentStart =
          segments.length > 0
            ? segments[segments.length - 1].start
            : earliestStart;
        const representative = entries
          .slice()
          .sort((a, b) => a.startTs - b.startTs)[0];
        const isRunning = entries.some(
          (entry) => entry.data.status === "running"
        );

        const aggregatedProcess: NormalizedProcess = {
          data: {
            ...representative.data,
            status: isRunning ? "running" : "stopped",
            start_time: new Date(earliestStart).toISOString(),
            end_time: isRunning ? "" : new Date(latestEnd).toISOString(),
          },
          startTs: earliestStart,
          endTs: latestEnd,
        };

        return {
          key: `process-${groupKey}`,
          label: (
            <div className="flex flex-col gap-1 text-sm text-gray-600">
              <span className="font-semibold text-gray-900">
                {representative.data.name}
              </span>
              <span className="text-xs text-gray-400">
                PID {representative.data.pid}
              </span>
            </div>
          ),
          start: earliestStart,
          end: latestEnd,
          segments,
          logs: groupedLogs.get(groupKey) ?? [],
          isBlacklisted: blacklistSet.has(
            representative.data.name.trim().toLowerCase()
          ),
          hasBar: segments.length > 0,
          process: aggregatedProcess,
          latestSegmentStart,
        };
      }
    );

    enrichedRows.sort((a, b) => {
      const aRunning = a.process?.data.status === "running";
      const bRunning = b.process?.data.status === "running";
      if (aRunning !== bRunning) {
        return aRunning ? -1 : 1;
      }
      if (a.latestSegmentStart !== b.latestSegmentStart) {
        return b.latestSegmentStart - a.latestSegmentStart;
      }
      const aName = a.process?.data.name ?? "";
      const bName = b.process?.data.name ?? "";

      return aName.localeCompare(bName);
    });

    const normalizedRows: TimelineRow[] = enrichedRows.map((entry) => {
      const { latestSegmentStart, ...row } = entry;
      void latestSegmentStart;

      return row;
    });

    const systemLogs = groupedLogs.get(SYSTEM_LOG_KEY) ?? [];
    if (systemLogs.length > 0) {
      const lastBucket = bucketSummary.buckets[bucketSummary.buckets.length - 1];
      normalizedRows.push({
        key: SYSTEM_LOG_KEY,
        label: (
          <div className="flex flex-col gap-1 text-sm text-gray-600">
            <span className="font-semibold text-gray-900">System activity</span>
            <span className="text-xs text-gray-400">Login / general activity</span>
          </div>
        ),
        start: bucketSummary.start,
        end: lastBucket ? lastBucket.end : bucketSummary.end,
        segments: [] as Array<{ start: number; end: number }>,
        logs: systemLogs,
        isBlacklisted: false,
        hasBar: false,
      });
    }

    return normalizedRows as TimelineRow[];
  }, [normalizedProcesses, groupedLogs, blacklistSet, bucketSummary]);

  const positionFor = useCallback(
    (timestamp: number) => {
      const buckets = bucketSummary.buckets;
      const bucketCount = buckets.length;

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
    },
    [bucketSummary]
  );

  return {
    rows,
    bucketSummary,
    positionFor,
  };
};
