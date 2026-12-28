import type { AgvStatus, EquipmentEventType, SimulationLogs } from "../types/log";
import type { PointId } from "../types/map";

/**
 * .log ファイルの書式は仮のもの。本物の書式が決まったら、このファイルと formatLogFile.ts を直す。
 * 1行に1件で、「日時 種類 ID 値」を空白で区切る（docs/api.md）
 */
const TIMESTAMP = /^(\d{4})[-/](\d{2})[-/](\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:[.,](\d{1,3}))?\s+/;
const AGV_STATUSES: AgvStatus[] = ["moving", "stopped", "charging", "transferring"];
const EQUIPMENT_EVENT_TYPES: EquipmentEventType[] = ["receiveReady", "unloadReady", "workReceived", "workHandedOver"];

/** 日時のある1行。words は日時より後ろを空白で区切ったもの */
interface LogLine {
  timeMs: number;
  words: string[];
}

/**
 * .log の中身を読む。経過時間は、最初の行の日時からの差で決める。
 * elapsedSec は進捗の経過時間。最後のログのあとも止まり続けていた時間を、集計から落とさないために使う
 */
export function parseLogFile(text: string, elapsedSec: number): SimulationLogs {
  const logs: SimulationLogs = {
    endSec: elapsedSec, goals: [], moves: [], rotations: [], statuses: [], equipmentEvents: [], warnings: [],
  };
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  const startMs = lines.map(splitLine).find((line) => line !== null)?.timeMs ?? 0;
  const unreadable = lines.filter((line) => !readLine(line, startMs, logs));
  if (unreadable.length > 0) {
    logs.warnings.push(`ログに読めない行が${unreadable.length}行あります（最初の行：${unreadable[0]}）`);
  }
  return logs;
}

/** 1行を読んで logs に足す。読めなければ false */
function readLine(text: string, startMs: number, logs: SimulationLogs): boolean {
  const line = splitLine(text);
  if (!line) return false;
  const timeSec = (line.timeMs - startMs) / 1000;
  if (!addRecord(line.words, timeSec, logs)) return false;
  logs.endSec = Math.max(logs.endSec, timeSec);
  return true;
}

/** 行の先頭の日時と、残りの言葉に分ける。日時がなければ null */
function splitLine(text: string): LogLine | null {
  const match = TIMESTAMP.exec(text);
  if (!match) return null;
  return { timeMs: toMs(match), words: text.slice(match[0].length).trim().split(/\s+/) };
}

/** 日時をミリ秒にする。差だけを使うので、時差は考えない */
function toMs([, year, month, day, hour, minute, second, fraction = ""]: RegExpExecArray): number {
  return Date.UTC(
    Number(year), Number(month) - 1, Number(day),
    Number(hour), Number(minute), Number(second), Number(fraction.padEnd(3, "0")),
  );
}

/** 種類に合わせて logs に足す。知らない種類や値、言葉の過不足があれば false */
function addRecord([kind, id, value, ...rest]: string[], timeSec: number, logs: SimulationLogs): boolean {
  if (!id || rest.length > 0) return false;
  if (kind === "ROTATE" && value === undefined) {
    logs.rotations.push({ timeSec, agvId: id });
    return true;
  }
  if (value === undefined) return false;
  switch (kind) {
    case "MOVE":
      return addMove(id, value, timeSec, logs);
    case "GOAL":
      return addGoal(id, value, timeSec, logs);
    case "STATUS":
      return addStatus(id, value, timeSec, logs);
    case "EQUIPMENT":
      return addEquipmentEvent(id, value, timeSec, logs);
    default:
      return false;
  }
}

/** 移動を足す。ポイントの番号でなければ false */
function addMove(agvId: string, value: string, timeSec: number, logs: SimulationLogs): boolean {
  const pointId = toPointId(value);
  if (pointId === null) return false;
  logs.moves.push({ timeSec, agvId, pointId });
  return true;
}

/** 目的地の変更を足す。「-」は目的地なし。ポイントの番号でなければ false */
function addGoal(agvId: string, value: string, timeSec: number, logs: SimulationLogs): boolean {
  const goalPointId = toPointId(value);
  if (goalPointId === null && value !== "-") return false;
  logs.goals.push({ timeSec, agvId, goalPointId });
  return true;
}

/** 文字をポイントの番号にする。整数でなければ null */
const toPointId = (value: string): PointId | null => (/^\d+$/.test(value) ? Number(value) : null);

/** AGVの状態を足す。知らない状態なら false */
function addStatus(agvId: string, value: string, timeSec: number, logs: SimulationLogs): boolean {
  const status = AGV_STATUSES.find((s) => s === value);
  if (!status) return false;
  logs.statuses.push({ timeSec, agvId, status });
  return true;
}

/** 装置のイベントを足す。知らない種類なら false */
function addEquipmentEvent(equipmentId: string, value: string, timeSec: number, logs: SimulationLogs): boolean {
  const type = EQUIPMENT_EVENT_TYPES.find((t) => t === value);
  if (!type) return false;
  logs.equipmentEvents.push({ timeSec, equipmentId, type });
  return true;
}
