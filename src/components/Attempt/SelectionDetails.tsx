import React from "react";
import type {
  TimelineRow,
  SelectionState,
} from "./useAuditTimelineData";
import { formatTime } from "./useAuditTimelineData";

type SelectionDetailsProps = {
  row: TimelineRow;
  state: SelectionState;
};

const SelectionDetails: React.FC<SelectionDetailsProps> = ({ row, state }) => {
  const process = row.process;
  const log = state.log;

  return (
    <div className="flex flex-col gap-2 text-sm text-gray-700">
      <div>
        <span className="font-semibold text-gray-900">
          {process ? process.data.name : "System activity"}
        </span>
        {process ? (
          <span className="ml-2 text-xs text-gray-400">
            PID {process.data.pid}
          </span>
        ) : null}
      </div>
      <div>
        Time:{" "}
        <span className="font-medium text-gray-900">
          {formatTime(state.timestamp)}
        </span>
      </div>
      {process ? (
        <>
          <div>
            Status:{" "}
            <span className="font-medium text-gray-900">
              {process.data.status === "running" ? "Running" : "Stopped"}
            </span>
          </div>
          <div>Started: {formatTime(process.startTs)}</div>
          <div>
            Ended:{" "}
            {process.data.end_time ? formatTime(process.endTs) : "Running"}
          </div>
        </>
      ) : (
        <div>System information</div>
      )}
      {log ? (
        <div>
          Latest event: <span className="font-medium">{log.details}</span>
          <div className="text-xs text-gray-500">
            {formatTime(log.timestamp)}
          </div>
        </div>
      ) : (
        <div>No events recorded at this timestamp.</div>
      )}
    </div>
  );
};

export default SelectionDetails;

