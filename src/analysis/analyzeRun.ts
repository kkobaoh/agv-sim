import type { RunData } from "../hooks/watchRun";
import { parseLogFile } from "../log/parseLogFile";
import type { Analysis } from "../types/analysis";
import { analyzeLogs } from "./analyzeLogs";

/** 実行の情報から、.log を読んで解析する */
export function analyzeRun({ logText, progress, map, config }: RunData): Analysis {
  return analyzeLogs(parseLogFile(logText, progress.elapsedSec), map, config);
}
