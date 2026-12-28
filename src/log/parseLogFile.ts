import type { SimulationLogs } from "../types/log";
import type { LogReader } from "./logReader";
import { readLine, type LineResult } from "./readLine";
import { chooseReader } from "./readers";

/**
 * .log の中身を読む。経過時間は、最初の行の日時からの差で決める。
 * elapsedSec は進捗の経過時間。最後のログのあとも止まり続けていた時間を、集計から落とさないために使う。
 * reader を渡さなければ、中身から書式を見分ける
 */
export function parseLogFile(text: string, elapsedSec: number, reader?: LogReader): SimulationLogs {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  const usedReader = reader ?? chooseReader(lines);
  const startMs = lines.map(usedReader.readTime).find((timed) => timed !== null)?.timeMs ?? 0;
  const results = lines.map((line) => readLine(line, startMs, usedReader));
  const entries = results.flatMap(({ entry }) => entry ?? []).sort((a, b) => a.timeSec - b.timeSec);
  return {
    entries,
    endSec: Math.max(elapsedSec, entries.at(-1)?.timeSec ?? 0),
    warnings: unreadableWarning(results.filter((result) => isUnreadable(result, usedReader))),
  };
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
