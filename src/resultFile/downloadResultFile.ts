import type { RunData } from "../hooks/watchRun";
import { downloadTextFile } from "../lib/downloadTextFile";
import { formatResultFile, resultFileName } from "./resultFile";

/** 結果画面に出している情報を、結果ファイルとしてダウンロードさせる */
export function downloadResultFile(data: RunData): void {
  downloadTextFile(resultFileName(data), formatResultFile(data));
}
