import type { LogEntry } from "../types/log";
import type { LogReader } from "./logReader";

/** 1行を読んだ結果。entry がなく unknown でもなければ、読めない行 */
export interface LineResult {
  line: string;
  entry: LogEntry | null;
  /** どの rule にも合わなかった（読み取り役の知らない種類の行） */
  unknown: boolean;
}

/** 1行を、読み取り役の表にしたがって出来事にする。経過時間は startMs からの差 */
export function readLine(line: string, startMs: number, reader: LogReader): LineResult {
  const timed = reader.readTime(line);
  if (!timed) return { line, entry: null, unknown: true };
  const rule = reader.rules.find(({ pattern }) => pattern.test(timed.rest));
  if (!rule) return { line, entry: null, unknown: true };
  const entry = rule.toEntry(rule.pattern.exec(timed.rest)!, (timed.timeMs - startMs) / 1000);
  return { line, entry, unknown: false };
}
