import type { LogEntry, SimulationLogs } from "../types/log";
import type { LogReader } from "./logReader";
import { simulatorReader } from "./readers/simulatorReader";

/**
 * .log の中身を読む。開始のログの日時を0秒とし、そこからの差を経過時間にする。開始のログより前の行は使わない。
 * elapsedSec は進捗の経過時間。最後のログのあとも止まり続けていた時間を、集計から落とさないために使う。
 * reader は書式ごとの読み取り役。今はシミュレータの書式しかないので、渡さなければそれを使う
 */
export function parseLogFile(text: string, elapsedSec: number, reader: LogReader = simulatorReader): SimulationLogs {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  const start = findStart(lines, reader);
  const results = start.lines.map((line) => readLine(line, start.timeMs, reader));
  const entries = results.flatMap(({ entry }) => entry ?? []).sort((a, b) => a.timeSec - b.timeSec);
  return {
    entries,
    endSec: Math.max(elapsedSec, entries.at(-1)?.timeSec ?? 0),
    warnings: [...start.warnings, ...unreadableWarning(results.filter((result) => isUnreadable(result, reader)))],
  };
}

/** 開始の時刻と、そのあとの行 */
interface LogStart {
  timeMs: number;
  /** 開始のログより後ろの行 */
  lines: string[];
  warnings: string[];
}

/** 最初の開始のログを探す。なければ、日時のある最初の行を開始とみなして警告する */
function findStart(lines: string[], reader: LogReader): LogStart {
  const startIndex = lines.findIndex((line) => isStartLine(line, reader));
  if (startIndex >= 0) {
    return { timeMs: reader.readTime(lines[startIndex]!)!.timeMs, lines: lines.slice(startIndex + 1), warnings: [] };
  }
  const firstTimed = lines.map(reader.readTime).find((timed) => timed !== null);
  if (!firstTimed) return { timeMs: 0, lines, warnings: [] };
  return { timeMs: firstTimed.timeMs, lines, warnings: ["ログに開始のログがありません。最初の行を開始とみなしました"] };
}

/** 開始のログの行か */
function isStartLine(line: string, reader: LogReader): boolean {
  const timed = reader.readTime(line);
  return timed !== null && reader.startPattern.test(timed.rest);
}

/** 警告する行か。知らない種類の行は、読み取り役が "ignore" なら黙って飛ばす */
function isUnreadable({ entry, unknown }: LineResult, reader: LogReader): boolean {
  if (entry) return false;
  return !unknown || reader.unknownLines === "warn";
}

/** 読めない行をまとめて1件の警告にする。なければ空 */
function unreadableWarning(results: LineResult[]): string[] {
  if (results.length === 0) return [];
  return [`ログに読めない行が${results.length}行あります（最初の行：${results[0]!.line}）`];
}

/** 1行を読んだ結果。entry がなく unknown でもなければ、読めない行 */
interface LineResult {
  line: string;
  entry: LogEntry | null;
  /** どの rule にも合わなかった（読み取り役の知らない種類の行） */
  unknown: boolean;
}

/** 1行を、読み取り役の表にしたがって出来事にする。経過時間は startMs からの差 */
function readLine(line: string, startMs: number, reader: LogReader): LineResult {
  const timed = reader.readTime(line);
  if (!timed) return { line, entry: null, unknown: true };
  const rule = reader.rules.find(({ pattern }) => pattern.test(timed.rest));
  if (!rule) return { line, entry: null, unknown: true };
  const entry = rule.toEntry(rule.pattern.exec(timed.rest)!, (timed.timeMs - startMs) / 1000);
  return { line, entry, unknown: false };
}
