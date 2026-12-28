import type { PointStat, StuckStop } from "../types/analysis";

/** 止まったままのAGVの渋滞を、ポイントごとにまとめる */
export function pointStats(stops: StuckStop[]): PointStat[] {
  const stats = new Map<string, PointStat>();
  for (const { agvId, pointId, congestedSec } of stops) {
    const stat = stats.get(pointId) ?? { pointId, congestedSec: 0, agvIds: [] };
    stat.congestedSec += congestedSec;
    if (!stat.agvIds.includes(agvId)) stat.agvIds.push(agvId);
    stats.set(pointId, stat);
  }
  return [...stats.values()];
}
