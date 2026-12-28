import type { Analysis } from "../types/analysis";
import type { SimulationLogs } from "../types/log";
import type { MapInfo } from "../types/map";
import type { SimulationConfig } from "../types/simulation";
import { agvStats } from "./agvStats";
import { buildTimeline } from "./buildTimeline";
import { edgeStats } from "./edgeStats";
import { equipmentStats } from "./equipmentStats";
import { pointStats } from "./pointStats";
import { toTransports } from "./transports";

/** 解析の入口。画面はこの関数の結果だけを使う */
export function analyzeLogs(logs: SimulationLogs, map: MapInfo, config: SimulationConfig): Analysis {
  const timeline = buildTimeline(logs, map.equipments);
  const edge = edgeStats(timeline.passes, map.pointDistances, config.agvSpeedMmPerSec);
  const equipment = equipmentStats(timeline, logs.equipmentEvents, map.equipments, config);
  return {
    endSec: logs.endSec,
    edges: edge.edges,
    points: pointStats(timeline.stuckStops),
    agvs: agvStats(timeline, logs.goals, map.pointDistances),
    equipments: equipment.equipments,
    transports: toTransports(timeline.transfers),
    openRequests: equipment.openRequests,
    warnings: [...logs.warnings, ...timeline.warnings, ...edge.warnings, ...equipment.warnings],
  };
}
