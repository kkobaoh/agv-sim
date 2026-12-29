import type { RunData } from "../hooks/watchRun";
import { FileReadError, parseJsonFile } from "../lib/fileReadError";
import { isRunData } from "./checkRunData";

const FORMAT = "agv-sim-result";
/** 中身の形を変えたら上げる。古い版のファイルは開けなくなる */
const VERSION = 3;

/** 結果画面を出すのに必要な情報（AGVの性能、マップ、進捗、ログ）を、1つのファイルの中身にする */
export function formatResultFile({ spec, map, progress, logText }: RunData): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, spec, map, progress, log: logText });
}

/** 結果ファイルの中身を読む。このアプリのファイルでなければ FileReadError を投げる */
export function parseResultFile(text: string): RunData {
  const file = toRecord(parseJsonFile(text, "結果ファイル"));
  if (file.format !== FORMAT) throw new FileReadError("このアプリの結果ファイルではありません。");
  if (file.version !== VERSION) throw new FileReadError(`結果ファイルの版（${String(file.version)}）に対応していません。`);
  const data = { spec: file.spec, map: file.map, progress: file.progress, logText: file.log };
  if (!isRunData(data)) throw new FileReadError("結果ファイルの中身が壊れています。");
  return data;
}

/** 項目を名前で読めるようにする。オブジェクトでなければ、項目のないものとして扱う */
function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}
