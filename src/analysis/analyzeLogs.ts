import { entriesOf } from "../log/entriesOf";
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
  const timeline = buildTimeline(logs, map.loadPorts);
  const edge = edgeStats(timeline.passes, map.edges, config.agvSpeedMmPerSec);
  const equipment = equipmentStats(timeline, entriesOf(logs.entries, "equipment"), map.loadPorts, config);
  return {
    endSec: logs.endSec,
    edges: edge.edges,
    points: pointStats(timeline.stuckStops),
    agvs: agvStats(timeline, entriesOf(logs.entries, "goal"), map.edges),
    equipments: equipment.equipments,
    transports: toTransports(timeline.transfers),
    openRequests: equipment.openRequests,
    warnings: [...logs.warnings, ...timeline.warnings, ...edge.warnings, ...equipment.warnings],
  };
}
