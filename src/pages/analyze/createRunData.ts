import type { RunData } from "../../hooks/watchRun";
import { parseLogFile } from "../../log/parseLogFile";
import { isMap } from "../../resultFile/checkRunData";
import type { MapInfo } from "../../types/map";
import type { AgvSpec } from "../../types/simulation";

/** ファイルを読めないときのエラー。message は画面にそのまま出す */
export class InputFileError extends Error {}

/**
 * 選んだログとマップから、結果画面に出す情報を作る。読めなければ InputFileError を投げる
 */
export function createRunData(logText: string, mapText: string, spec: AgvSpec): RunData {
  const map = parseMapFile(mapText);
  const logs = parseLogFile(logText, 0);
  if (logs.entries.length === 0) throw new InputFileError("ログファイルに、読める行がありません。書式に合う読み取り役があるか確かめてください。");
  return {
    spec,
    map,
    progress: { state: "completed", elapsedSec: logs.endSec, durationSec: logs.endSec },
    logText,
  };
}

/** マップのファイル（GET map と同じ形のJSON）を読む */
function parseMapFile(text: string): MapInfo {
  try {
    const value: unknown = JSON.parse(text);
    if (isMap(value)) return value;
  } catch {
    // 下でまとめてエラーにする
  }
  throw new InputFileError("マップファイルを読めません。points・edges・loadPorts のあるJSONを選んでください。");
}
