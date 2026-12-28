import type { AgvStatus, EquipmentEventType, LogEntry, SimulationLogs } from "../types/log";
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
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  const startMs = lines.map(splitLine).find((line) => line !== null)?.timeMs ?? 0;
  const results = lines.map((line) => ({ line, entry: readLine(line, startMs) }));
  const entries = results.flatMap(({ entry }) => entry ?? []).sort((a, b) => a.timeSec - b.timeSec);
  return {
    entries,
    endSec: Math.max(elapsedSec, entries.at(-1)?.timeSec ?? 0),
    warnings: unreadableWarning(results.filter(({ entry }) => !entry).map(({ line }) => line)),
  };
}

/** 読めない行をまとめて1件の警告にする。なければ空 */
function unreadableWarning(lines: string[]): string[] {
  return lines.length > 0 ? [`ログに読めない行が${lines.length}行あります（最初の行：${lines[0]}）`] : [];
}

/** 1行を読む。読めなければ null */
function readLine(text: string, startMs: number): LogEntry | null {
  const line = splitLine(text);
  return line && toEntry(line.words, (line.timeMs - startMs) / 1000);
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

/** 「種類 ID 値」を1件のログにする。知らない種類や値、言葉の過不足があれば null */
function toEntry([kind, id, value, ...rest]: string[], timeSec: number): LogEntry | null {
  if (!id || rest.length > 0) return null;
  if (kind === "ROTATE") return value === undefined ? { kind: "rotate", timeSec, agvId: id } : null;
  if (value === undefined) return null;
  switch (kind) {
    case "MOVE": {
      const pointId = toPointId(value);
      return pointId === null ? null : { kind: "move", timeSec, agvId: id, pointId };
    }
    case "GOAL": {
      const goalPointId = toPointId(value);
      return goalPointId === null && value !== "-" ? null : { kind: "goal", timeSec, agvId: id, goalPointId };
    }
    case "STATUS": {
      const status = AGV_STATUSES.find((s) => s === value);
      return status ? { kind: "status", timeSec, agvId: id, status } : null;
    }
    case "EQUIPMENT": {
      const type = EQUIPMENT_EVENT_TYPES.find((t) => t === value);
      return type ? { kind: "equipment", timeSec, equipmentId: id, type } : null;
    }
    default:
      return null;
  }
}

/** 文字をポイントの番号にする。整数でなければ null */
const toPointId = (value: string): PointId | null => (/^\d+$/.test(value) ? Number(value) : null);
