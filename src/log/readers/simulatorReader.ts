import { AGV_STATUSES, EQUIPMENT_EVENT_TYPES, type LogEntry, type SimulationLogs } from "../../types/log";
import type { PointId } from "../../types/map";
import { readTimeAtLineStart, type LogReader } from "../logReader";

/** 文字をポイントの番号にする。整数でなければ null */
const toPointId = (value: string): PointId | null => (/^\d+$/.test(value) ? Number(value) : null);

/**
 * シミュレータの .log の読み取り役。書式は仮のもの（docs/api.md）。
 * 1行に1件で、「日時 種類 ID 値」を空白で区切る。開始のログは「日時 START」、終了のログは「日時 END」。書く側は、下の formatSimulatorLog
 */
export const simulatorReader: LogReader = {
  name: "シミュレータ",
  readTime: readTimeAtLineStart,
  startPattern: /^START$/,
  endPattern: /^END$/,
  unknownLines: "warn",
  rules: [
    {
      pattern: /^MOVE\s+(\S+)\s+(\S+)$/,
      toEntry: ([, agvId, value], timeSec) => {
        const pointId = toPointId(value!);
        return pointId === null ? null : { kind: "move", timeSec, agvId: agvId!, pointId };
      },
    },
    {
      pattern: /^ROTATE\s+(\S+)$/,
      toEntry: ([, agvId], timeSec) => ({ kind: "rotate", timeSec, agvId: agvId! }),
    },
    {
      // 「-」は目的地なし
      pattern: /^GOAL\s+(\S+)\s+(\S+)$/,
      toEntry: ([, agvId, value], timeSec) => {
        const goalPointId = toPointId(value!);
        if (goalPointId === null && value !== "-") return null;
        return { kind: "goal", timeSec, agvId: agvId!, goalPointId };
      },
    },
    {
      pattern: /^STATUS\s+(\S+)\s+(\S+)$/,
      toEntry: ([, agvId, value], timeSec) => {
        const status = AGV_STATUSES.find((s) => s === value);
        return status ? { kind: "status", timeSec, agvId: agvId!, status } : null;
      },
    },
    {
      pattern: /^EQUIPMENT\s+(\S+)\s+(\S+)$/,
      toEntry: ([, equipmentId, value], timeSec) => {
        const type = EQUIPMENT_EVENT_TYPES.find((t) => t === value);
        return type ? { kind: "equipment", timeSec, equipmentId: equipmentId!, type } : null;
      },
    },
  ],
};

/** ログをシミュレータの .log の書式にする。simulatorReader の逆で、モックが使う。開始のログに続けて、endSec までの行を書く。ended なら、endSec の時刻で終了のログも書く */
export function formatSimulatorLog(logs: SimulationLogs, startedAt: number, ended: boolean): string {
  const lines = logs.entries
    .filter(({ timeSec }) => timeSec <= logs.endSec)
    .map((entry) => `${formatTimestamp(startedAt + entry.timeSec * 1000)} ${formatEntry(entry)}\n`);
  const endLines = ended ? [`${formatTimestamp(startedAt + logs.endSec * 1000)} END\n`] : [];
  return [`${formatTimestamp(startedAt)} START\n`, ...lines, ...endLines].join("");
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
