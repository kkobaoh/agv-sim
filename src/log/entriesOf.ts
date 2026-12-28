import type { LogEntry } from "../types/log";

/** 指定した種類のログだけを取り出す */
export function entriesOf<K extends LogEntry["kind"]>(entries: LogEntry[], kind: K): Extract<LogEntry, { kind: K }>[] {
  return entries.filter((entry): entry is Extract<LogEntry, { kind: K }> => entry.kind === kind);
}
