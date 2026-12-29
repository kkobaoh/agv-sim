import type { PointStat } from "../../types/analysis";
import type { Timeline } from "../../types/timeline";
import { groupBy, sum } from "../../lib/collections";

/** 止まったままのAGVの渋滞を、ポイントごとに集計する */
export function pointStats(timeline: Timeline): PointStat[] {
  const stopsByPoint = groupBy(timeline.stuckStops, (s) => s.pointId);
  return [...stopsByPoint].map(([pointId, stops]) => ({
    pointId,
    congestedSec: sum(stops.map((s) => s.congestedSec)),
    agvIds: [...new Set(stops.map((s) => s.agvId))],
  }));
}
