import type { LogEntry, SimulationLogs } from "../types/log";

/** モックのログを .log の書式にする。parseLogFile の逆。endSec までの行だけを書く */
export function formatLogFile(logs: SimulationLogs, startedAt: number): string {
  return logs.entries
    .filter(({ timeSec }) => timeSec <= logs.endSec)
    .map((entry) => `${formatTimestamp(startedAt + entry.timeSec * 1000)} ${formatEntry(entry)}\n`)
    .join("");
}

/** 日時より後ろの「種類 ID 値」 */
function formatEntry(entry: LogEntry): string {
  switch (entry.kind) {
    case "move":
      return `MOVE ${entry.agvId} ${entry.pointId}`;
    case "rotate":
      return `ROTATE ${entry.agvId}`;
    case "goal":
      return `GOAL ${entry.agvId} ${entry.goalPointId ?? "-"}`;
    case "status":
      return `STATUS ${entry.agvId} ${entry.status}`;
    case "equipment":
      return `EQUIPMENT ${entry.equipmentId} ${entry.type}`;
  }
}

/** 「2026-12-28 09:00:00.000」の形（協定世界時） */
const formatTimestamp = (ms: number) => new Date(ms).toISOString().replace("T", " ").replace("Z", "");
