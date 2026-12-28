import type { SimulationLogs } from "../types/log";

/** モックのログを .log の書式にする。parseLogFile の逆。endSec までの行だけを、時刻の順に書く */
export function formatLogFile(logs: SimulationLogs, startedAt: number): string {
  return toRecords(logs)
    .filter(({ timeSec }) => timeSec <= logs.endSec)
    .sort((a, b) => a.timeSec - b.timeSec)
    .map(({ timeSec, text }) => `${formatTimestamp(startedAt + timeSec * 1000)} ${text}\n`)
    .join("");
}

/** 日時より後ろの部分を、種類ごとに作る */
function toRecords(logs: SimulationLogs): { timeSec: number; text: string }[] {
  return [
    ...logs.moves.map((l) => ({ timeSec: l.timeSec, text: `MOVE ${l.agvId} ${l.pointId}` })),
    ...logs.rotations.map((l) => ({ timeSec: l.timeSec, text: `ROTATE ${l.agvId}` })),
    ...logs.goals.map((l) => ({ timeSec: l.timeSec, text: `GOAL ${l.agvId} ${l.goalPointId ?? "-"}` })),
    ...logs.statuses.map((l) => ({ timeSec: l.timeSec, text: `STATUS ${l.agvId} ${l.status}` })),
    ...logs.equipmentEvents.map((l) => ({ timeSec: l.timeSec, text: `EQUIPMENT ${l.equipmentId} ${l.type}` })),
  ];
}

/** 「2026-12-28 09:00:00.000」の形（協定世界時） */
const formatTimestamp = (ms: number) => new Date(ms).toISOString().replace("T", " ").replace("Z", "");
