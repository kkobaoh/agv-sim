import type { LogEntry } from "../types/log";

/**
 * ログの書式ごとの「読み取り役」。書式が違うログは、これを1つ足せば解析できる。
 * 解析が使うのは LogEntry の5種類（移動・回転・目的地・状態・装置の知らせ）だけなので、行をそのどれかに直せればよい
 */
export interface LogReader {
  /** 画面や警告に出す、書式の名前 */
  name: string;
  /** 行から日時を取り出す。日時のない行は null */
  readTime: (line: string) => TimedLine | null;
  /** 開始のログの行（日時を除いた残り）に合う形。この行の日時が0秒になる */
  startPattern: RegExp;
  /** 終了のログの行に合う形。この行の日時が、終わりの時刻になる。これより後ろの行は使わない */
  endPattern: RegExp;
  /** 行の読み方の表。上から順に試し、最初に pattern が合ったものを使う */
  rules: LineRule[];
  /** どの rule にも合わない行の扱い。運用のログのように関係のない行が混ざるなら "ignore" */
  unknownLines: "warn" | "ignore";
}

/** 日時を取り出した1行 */
export interface TimedLine {
  /** 日時（ミリ秒）。行どうしの差だけを使う */
  timeMs: number;
  /** 日時を除いた残り。rules の pattern はこれに当てる */
  rest: string;
}

/** 1種類の行の読み方 */
export interface LineRule {
  pattern: RegExp;
  /** pattern に合った行を、出来事1件にする。値がおかしければ null（読めない行として警告する） */
  toEntry: (match: RegExpExecArray, timeSec: number) => LogEntry | null;
}

const TIMESTAMP = /^(\d{4})[-/](\d{2})[-/](\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:[.,](\d{1,3}))?\s+/;

/** 行の先頭の「2026-12-28 09:00:00.000」の形の日時を読む。多くの書式で使える readTime */
export function readTimeAtLineStart(line: string): TimedLine | null {
  const match = TIMESTAMP.exec(line);
  if (!match) return null;
  return { timeMs: toMs(match), rest: line.slice(match[0].length).trim() };
}

/** 日時をミリ秒にする。差だけを使うので、時差は考えない */
function toMs([, year, month, day, hour, minute, second, fraction = ""]: RegExpExecArray): number {
  return Date.UTC(
    Number(year), Number(month) - 1, Number(day),
    Number(hour), Number(minute), Number(second), Number(fraction.padEnd(3, "0")),
  );
}
