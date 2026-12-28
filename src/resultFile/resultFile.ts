import type { RunData } from "../hooks/watchRun";
import { isRunData } from "./checkRunData";

const FORMAT = "agv-sim-result";
/** 中身の形を変えたら上げる。古い版のファイルは開けなくなる */
const VERSION = 1;

/** 結果ファイルを読めないときのエラー。message は画面にそのまま出す */
export class ResultFileError extends Error {}

/** 結果画面を出すのに必要な情報（設定、マップ、進捗、ログ）を、1つのファイルの中身にする */
export function formatResultFile({ config, map, progress, logText }: RunData): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, config, map, progress, log: logText });
}

/** 結果ファイルの中身を読む。このアプリのファイルでなければ ResultFileError を投げる */
export function parseResultFile(text: string): RunData {
  const file = parseJson(text);
  if (file.format !== FORMAT) throw new ResultFileError("このアプリの結果ファイルではありません。");
  if (file.version !== VERSION) throw new ResultFileError(`結果ファイルの版（${String(file.version)}）に対応していません。`);
  const data = { config: file.config, map: file.map, progress: file.progress, logText: file.log };
  if (!isRunData(data)) throw new ResultFileError("結果ファイルの中身が壊れています。");
  return data;
}

/** JSONとして読む。読めないものと、オブジェクトでないものはエラーにする */
function parseJson(text: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value === "object" && value !== null) return value as Record<string, unknown>;
  } catch {
    // 下でまとめてエラーにする
  }
  throw new ResultFileError("結果ファイルを読めません（JSONではありません）。");
}

/** ダウンロードするときのファイル名。設定の違いがわかるようにする */
export function resultFileName({ config }: RunData): string {
  return `agv-sim-result_agv${config.agvCount}_eq${config.equipmentCount}_${Math.round(config.durationMin)}min.json`;
}
