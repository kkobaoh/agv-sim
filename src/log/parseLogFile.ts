import type { LogEntry, SimulationLogs } from "../types/log";
import type { LogReader } from "./logReader";
import { simulatorReader } from "./readers/simulatorReader";

/**
 * .log の中身を読む。開始のログの日時を0秒とし、そこからの差を経過時間にする。
 * 使うのは、開始のログと終了のログの間の行だけ。終わりの時刻は、終了のログの日時で決める。
 * 終了のログがなければ（実行中など）、elapsedSec と最後の行のうち、遅いほうを終わりとする。
 * reader は書式ごとの読み取り役。今はシミュレータの書式しかないので、渡さなければそれを使う
 */
export function parseLogFile(text: string, elapsedSec: number, reader: LogReader = simulatorReader): SimulationLogs {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  const range = findRange(lines, reader);
  const results = range.lines.map((line) => readLine(line, range.startMs, reader));
  const entries = results.flatMap(({ entry }) => entry ?? []).sort((a, b) => a.timeSec - b.timeSec);
  return {
    entries,
    endSec: range.endSec ?? Math.max(elapsedSec, entries.at(-1)?.timeSec ?? 0),
    warnings: [...range.warnings, ...unreadableWarning(results.filter((result) => isUnreadable(result, reader)))],
  };
}

/** ログのうち、解析に使う範囲 */
interface LogRange {
  /** 開始の日時（ミリ秒） */
  startMs: number;
  /** 終了のログまでの秒数。終了のログがなければ null */
  endSec: number | null;
  /** 開始のログと終了のログの間の行 */
  lines: string[];
  warnings: string[];
}

/** 最初の開始のログと、そのあとの最初の終了のログを探す */
function findRange(lines: string[], reader: LogReader): LogRange {
  const start = findStart(lines, reader);
  const endIndex = start.lines.findIndex((line) => matchesLine(line, reader, reader.endPattern));
  if (endIndex < 0) return { ...start, endSec: null };
  const endMs = reader.readTime(start.lines[endIndex]!)!.timeMs;
  return { ...start, endSec: (endMs - start.startMs) / 1000, lines: start.lines.slice(0, endIndex) };
}

/** 最初の開始のログを探す。なければ、日時のある最初の行を開始とみなして警告する */
function findStart(lines: string[], reader: LogReader): Omit<LogRange, "endSec"> {
  const startIndex = lines.findIndex((line) => matchesLine(line, reader, reader.startPattern));
  if (startIndex >= 0) {
    return { startMs: reader.readTime(lines[startIndex]!)!.timeMs, lines: lines.slice(startIndex + 1), warnings: [] };
  }
  const firstTimed = lines.map(reader.readTime).find((timed) => timed !== null);
  if (!firstTimed) return { startMs: 0, lines, warnings: [] };
  return { startMs: firstTimed.timeMs, lines, warnings: ["ログに開始のログがありません。最初の行を開始とみなしました"] };
}

/** 日時があり、残りが pattern に合う行か */
function matchesLine(line: string, reader: LogReader, pattern: RegExp): boolean {
  const timed = reader.readTime(line);
  return timed !== null && pattern.test(timed.rest);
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
