import type { RunData } from "../../hooks/watchRun";
import { entriesOf } from "../../log/entriesOf";
import { parseLogFile } from "../../log/parseLogFile";
import { isMap } from "../../resultFile/checkRunData";
import type { SimulationLogs } from "../../types/log";
import type { MapInfo } from "../../types/map";
import type { TransferSpec } from "../../analysis/equipmentStats";

/** 標準時間の計算に使う、AGVの性能 */
export interface AgvSpec extends TransferSpec {
  agvSpeedMmPerSec: number;
}

/** ファイルを読めないときのエラー。message は画面にそのまま出す */
export class InputFileError extends Error {}

/**
 * 選んだログとマップから、結果画面に出す情報を作る。
 * 台数と時間は入力させず、ログとマップから数える。読めなければ InputFileError を投げる
 */
export function createRunData(logText: string, mapText: string, spec: AgvSpec): RunData {
  const map = parseMapFile(mapText);
  const logs = parseLogFile(logText, 0);
  if (logs.entries.length === 0) throw new InputFileError("ログファイルに、読める行がありません。書式に合う読み取り役があるか確かめてください。");
  return {
    config: { ...spec, agvCount: countAgvs(logs), equipmentCount: countEquipments(map), durationMin: logs.endSec / 60 },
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

/** マップにある装置の台数。ロードポートが複数ある装置も1台と数える */
function countEquipments(map: MapInfo): number {
  return new Set(map.loadPorts.map((port) => port.equipmentId)).size;
}

/** ログに出てくるAGVの台数 */
function countAgvs(logs: SimulationLogs): number {
  return new Set(entriesOf(logs.entries, "move").map((move) => move.agvId)).size;
}
