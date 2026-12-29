import type { RunData } from "../../hooks/watchRun";
import { FileReadError, parseJsonFile } from "../../lib/fileReadError";
import { parseLogFile } from "../../log/parseLogFile";
import { isMap } from "../../resultFile/checkRunData";
import type { MapInfo } from "../../types/map";
import type { AgvSpec } from "../../types/simulation";

/**
 * 選んだログとマップから、結果画面に出す情報を作る。読めなければ FileReadError を投げる
 */
export function createRunData(logText: string, mapText: string, spec: AgvSpec): RunData {
  const map = parseMapFile(mapText);
  const logs = parseLogFile(logText, 0);
  if (logs.entries.length === 0) throw new FileReadError("ログファイルに、読める行がありません。書式に合う読み取り役があるか確かめてください。");
  return {
    spec,
    map,
    progress: { state: "completed", elapsedSec: logs.endSec, durationSec: logs.endSec },
    logText,
  };
}

/** マップのファイル（GET map と同じ形のJSON）を読む */
function parseMapFile(text: string): MapInfo {
  const map = parseJsonFile(text, "マップファイル");
  if (!isMap(map)) throw new FileReadError("マップファイルを読めません。points・edges・loadPorts のあるJSONを選んでください。");
  return map;
}
