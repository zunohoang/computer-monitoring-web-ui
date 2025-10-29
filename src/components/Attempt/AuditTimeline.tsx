import React, { useEffect, useRef, useState } from "react";
import { Empty, Popover } from "antd";
import type { Process, AuditLog, ProcessBlacklist } from "../../types";
import SelectionDetails from "./SelectionDetails";
import {
  useAuditTimelineData,
  formatTime,
} from "./useAuditTimelineData";
import type {
  SelectionState,
  TimelineRow,
  NormalizedLog,
} from "./useAuditTimelineData";

import { useDragScroll } from "./useDragScroll";

const LABEL_WIDTH_PX = 192;
const MIN_TRACK_WIDTH_PX = 480;
const CELL_WIDTH_PX = 100;
const TRACK_HEIGHT_PX = 28;
const BAR_HEIGHT_PX = 8;

type AuditTimelineProps = {
  processes: Process[];
  logs: AuditLog[];
  blacklist: ProcessBlacklist[];
  startTime?: string;
  endTime?: string;
};

const AuditTimeline: React.FC<AuditTimelineProps> = ({
  processes,
  logs,
  blacklist,
  startTime,
  endTime,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<SelectionState | null>(null);
  const [viewMode, setViewMode] = useState<"timeline" | "compact">("timeline");
  const isTimelineView = viewMode === "timeline";

  const { rows, bucketSummary, positionFor } = useAuditTimelineData({
    processes,
    logs,
    blacklist,
    startTime,
    endTime,
  });

  const { consumeClickSuppression } = useDragScroll(scrollContainerRef, {
    enabled: isTimelineView,
  });

  const buckets = bucketSummary.buckets;
  const bucketCount = buckets.length;
  const effectiveBucketCount = Math.max(bucketCount, 1);

  const trackWidthPx = Math.max(
    effectiveBucketCount * CELL_WIDTH_PX,
    MIN_TRACK_WIDTH_PX
  );
  const totalWidthPx = trackWidthPx + LABEL_WIDTH_PX + 1*CELL_WIDTH_PX;
  const totalWidthValue = isTimelineView ? `${totalWidthPx}px` : "100%";
  const axisTrackStyle: React.CSSProperties = isTimelineView
    ? { width: `${trackWidthPx}px` }
    : { flex: 1, minWidth: 0 };
  const rowTrackStyle: React.CSSProperties = isTimelineView
    ? { width: `${trackWidthPx}px`, height: `${TRACK_HEIGHT_PX}px` }
    : { flex: 1, minWidth: 0, height: `${TRACK_HEIGHT_PX}px` };
  const spacerStyle: React.CSSProperties = { width: `${CELL_WIDTH_PX}px` };
  const spacerRowStyle: React.CSSProperties = {
    ...spacerStyle,
    height: `${TRACK_HEIGHT_PX}px`,
  };
  const containerClassName = isTimelineView
    ? "w-full overflow-x-auto select-none cursor-grab"
    : "w-full select-none";
  const getToggleButtonClass = (mode: "timeline" | "compact") =>
    `rounded-md border px-3 py-1.5 text-sm font-medium transition ${
      viewMode === mode
        ? "border-indigo-500 bg-indigo-50 text-indigo-600 shadow-sm"
        : "border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50"
    }`;

  const handleTrackClick = (
    row: TimelineRow,
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    if (consumeClickSuppression()) {
      event.preventDefault();
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const percent = Math.min(
      Math.max((event.clientX - rect.left) / rect.width, 0),
      1
    );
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
      return Math.abs(log.timestamp - timestamp) <
        Math.abs(closest.timestamp - timestamp)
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

  const handlePopoverOpenChange = (open: boolean) => {
    if (!open) {
      setSelection(null);
    }
  };

  useEffect(() => {
    if (!isTimelineView) {
      return;
    }
    const container = scrollContainerRef.current;
    if (container) {
      container.scrollLeft = container.scrollWidth;
    }
  }, [bucketSummary, rows, isTimelineView]);

  useEffect(() => {
    if (!isTimelineView) {
      setSelection(null);
    }
  }, [isTimelineView]);

  if (!rows.length) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex justify-center py-8">
          <Empty
            description="No timeline data available."
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className={getToggleButtonClass("timeline")}
          onClick={() => setViewMode("timeline")}
          aria-pressed={isTimelineView}
        >
          Full timeline
        </button>
        <button
          type="button"
          className={getToggleButtonClass("compact")}
          onClick={() => setViewMode("compact")}
          aria-pressed={!isTimelineView}
        >
          Compact table
        </button>
      </div>  

      <div
        ref={scrollContainerRef}
        className={containerClassName}
        style={{ width: "100%" }}
      >
        <div className="flex flex-col" style={{ width: totalWidthValue }}>
          <div className="flex items-center gap-4">
            <div className="flex w-48 min-w-[12rem] items-center justify-start text-xs font-semibold uppercase tracking-wide text-gray-400">
              Timeline
            </div>
            {/* Hiển thị trục thời gian */}
            <div className={`flex items-stretch shadow-sm ${isTimelineView ? "" : "flex-1 min-w-0"}`}>
              {isTimelineView ? (
                <>
                  <div
                    className="relative flex w-full overflow-hidden rounded-l-lg border border-gray-200 border-r-0 bg-white"
                    style={axisTrackStyle}
                  >
                    <div className="pointer-events-none absolute inset-0">
                      {buckets.map((bucket, index) => {
                        if (index === 0) {
                          return null;
                        }
                        const left = positionFor(bucket.start);
                        return (
                          <div
                            key={`tick-${bucket.start}-${index}`}
                            className="absolute top-0 h-full border-l border-dashed border-slate-300"
                            style={{ left: `${left}%` }}
                          />
                        );
                      })}
                    </div>
                    <div className="flex w-full">
                      {buckets.map((bucket, index) => {
                        const label =
                          index === buckets.length - 1
                            ? formatTime(bucket.end)
                            : formatTime(bucket.start);
                        return (
                          <div
                            key={`bucket-label-${bucket.start}-${index}`}
                            className="flex flex-1 items-center justify-center border-r border-gray-100 py-2 text-[11px] font-medium text-gray-600 last:border-r-0"
                          >
                            {label}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div
                    aria-hidden
                    className="rounded-r-lg border border-gray-200 border-l-0 bg-white"
                    style={spacerStyle}
                  />
                </>
              ) : (
                <>
                  <div
                    className="flex w-full items-center justify-between rounded-l-lg border py-3 border-gray-200 border-r-0 bg-white text-[11px] font-medium text-gray-600"
                    style={axisTrackStyle}
                  >
                    <span>{formatTime(bucketSummary.start)}</span>
                    <span>{formatTime(bucketSummary.end)}</span>
                  </div>
                  <div
                    aria-hidden
                    className="flex-shrink-0 rounded-r-lg border border-gray-200 border-l-0 bg-white"
                    style={spacerStyle}
                  />
                </>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {rows.map((row) => (
              <div className="flex items-center gap-4" key={row.key}>
                <div className="flex w-48 min-w-[12rem] flex-shrink-0 items-center">
                  {row.label}
                </div>
                <div className={`flex items-stretch shadow-sm ${isTimelineView ? "" : "flex-1 min-w-0"}`}>
                  <div
                    className="relative flex items-center overflow-hidden rounded-l-lg border border-gray-200 border-r-0 bg-gray-50"
                    style={rowTrackStyle}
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

                    {row.segments.map((segment, index) => {
                      const startPercent = positionFor(segment.start);
                      const endPercent = positionFor(segment.end);
                      const widthPercent = Math.max(
                        endPercent - startPercent,
                        0.75
                      );
                      return (
                        <div
                          key={`segment-${row.key}-${index}`}
                          className={`absolute rounded-full ${
                            row.isBlacklisted
                              ? "bg-gradient-to-r from-red-200 via-red-300 to-red-500 ring-2 ring-red-300"
                              : "bg-gradient-to-r from-blue-200 via-blue-300 to-blue-500"
                          }`}
                          style={{
                            top: `calc(50% - ${BAR_HEIGHT_PX / 2}px)`,
                            height: `${BAR_HEIGHT_PX}px`,
                            left: `${startPercent}%`,
                            width: `${Math.min(widthPercent, 100 - startPercent)}%`,
                          }}
                        />
                      );
                    })}

                    {selection?.rowKey === row.key && (
                      <Popover
                        open
                        content={<SelectionDetails row={row} state={selection} />}
                        style={{ maxWidth: 320 }}
                        placement="top"
                        trigger="click"
                        onOpenChange={handlePopoverOpenChange}
                      >
                        <div
                          className="pointer-events-none absolute top-0 flex h-full items-stretch"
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
                  <div
                    aria-hidden
                    className="flex-shrink-0 rounded-r-lg border border-gray-200 border-l-0 bg-white"
                    style={spacerRowStyle}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuditTimeline;
