import type { Activity, AgvSegment, AgvStat, Pass, Timeline } from "../types/analysis";
import type { MapInfo } from "../types/map";
import { groupBy, sum } from "./collections";
import { edgeKey, toDistanceMap } from "./edgeStats";

const ACTIVITIES: Activity[] = [
  "loadedRun", "emptyRun", "turning", "transferring", "waitingPermit", "charging", "congested", "idle",
];

/** AGVごとに、行動別の時間、走った距離、目的地の変更回数を集計する */
export function agvStats(timeline: Timeline, map: MapInfo): AgvStat[] {
  const distances = toDistanceMap(map.edges);
  const segmentsByAgv = groupBy(timeline.segments, (s) => s.agvId);
  const passesByAgv = groupBy(timeline.passes, (p) => p.agvId);
  const agvIds = new Set([...segmentsByAgv.keys(), ...passesByAgv.keys()]);
  return [...agvIds].map((agvId) => {
    const passes = passesByAgv.get(agvId) ?? [];
    return {
      agvId,
      secByActivity: secByActivity(segmentsByAgv.get(agvId) ?? []),
      loadedDistanceMm: distanceMm(passes.filter((p) => p.loaded), distances),
      emptyDistanceMm: distanceMm(passes.filter((p) => !p.loaded), distances),
      goalChanges: timeline.goalChanges.filter((c) => c.agvId === agvId).length,
    };
  });
}

/** 行動ごとの、区間の長さの合計 */
function secByActivity(segments: AgvSegment[]): Record<Activity, number> {
  const secOf = (activity: Activity) =>
    sum(segments.filter((s) => s.activity === activity).map((s) => s.endSec - s.startSec));
  return Object.fromEntries(ACTIVITIES.map((activity) => [activity, secOf(activity)])) as Record<Activity, number>;
}

/** 通った通路の長さの合計。マップにない通路は0とする */
function distanceMm(passes: Pass[], distances: Map<string, number>): number {
  return sum(passes.map((p) => distances.get(edgeKey(p.from, p.to)) ?? 0));
}
