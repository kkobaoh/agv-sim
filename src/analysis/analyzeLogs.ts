import type { RunData } from "../hooks/watchRun";
import { parseLogFile } from "../log/parseLogFile";
import type { Analysis } from "../types/analysis";
import type { SimulationLogs } from "../types/log";
import type { MapInfo } from "../types/map";
import type { AgvSpec } from "../types/simulation";
import { agvStats } from "./stats/agvStats";
import { buildTimeline } from "./timeline/buildTimeline";
import { edgeStats } from "./stats/edgeStats";
import { equipmentStats } from "./stats/equipmentStats";
import { pointStats } from "./stats/pointStats";
import { summarize } from "./stats/summarize";
import { toTransports } from "./stats/transports";
import { findWarnings } from "./stats/warnings";

/**
 * 解析の入口。画面はこの関数の結果だけを使う。
 * ログ → タイムライン（起きたこと）→ 集計 → 全体のまとめ、の順に求める。集計はタイムラインとマップだけを読む
 */
export function analyzeLogs(logs: SimulationLogs, map: MapInfo, spec: AgvSpec): Analysis {
  const timeline = buildTimeline(logs, map.loadPorts);
  const agvs = agvStats(timeline, map);
  const transports = toTransports(timeline.transfers);
  return {
    endSec: logs.endSec,
    summary: summarize(timeline, agvs, transports),
    edges: edgeStats(timeline, map, spec),
    points: pointStats(timeline),
    agvs,
    equipments: equipmentStats(timeline, map, spec),
    transports,
    warnings: [...logs.warnings, ...findWarnings(timeline, map)],
  };
}

/** 実行の情報から、.log を読んで解析する */
export function analyzeRun({ logText, progress, map, spec }: RunData): Analysis {
  return analyzeLogs(parseLogFile(logText, progress.elapsedSec), map, spec);
}
