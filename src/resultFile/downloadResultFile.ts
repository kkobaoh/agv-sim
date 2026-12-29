import type { RunData } from "../hooks/watchRun";
import { downloadTextFile } from "../lib/downloadTextFile";
import type { Analysis } from "../types/analysis";
import { formatResultFile } from "./resultFile";

/** 結果画面に出している情報を、結果ファイルとしてダウンロードさせる */
export function downloadResultFile(data: RunData, analysis: Analysis): void {
  downloadTextFile(resultFileName(analysis), formatResultFile(data));
}

/** ファイル名。AGVと装置の台数、時間を入れて、違いがわかるようにする */
export function resultFileName({ agvs, equipments, endSec }: Analysis): string {
  return `agv-sim-result_agv${agvs.length}_eq${equipments.length}_${Math.round(endSec / 60)}min.json`;
}
