import type { EdgeStat, Timeline } from "../types/analysis";
import type { Edge, MapInfo, PointId } from "../types/map";
import type { AgvSpec } from "../types/simulation";
import { groupBy, sum } from "../lib/collections";

/** 向きを区別しない通路のキー */
export const edgeKey = (a: PointId, b: PointId) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** 通路のキーから距離（mm）を引けるようにする */
export function toDistanceMap(edges: Edge[]): Map<string, number> {
  return new Map(edges.map((e) => [edgeKey(e.pointA, e.pointB), e.distanceMm]));
}

/** 通路ごとに、通過回数、渋滞時間、標準の走行時間からの遅れを集計する */
export function edgeStats(timeline: Timeline, map: MapInfo, spec: AgvSpec): EdgeStat[] {
  const passesByEdge = groupBy(timeline.passes, (p) => edgeKey(p.from, p.to));
  const edgesByKey = groupBy(map.edges, (e) => edgeKey(e.pointA, e.pointB));
  return [...edgesByKey].map(([key, [edge]]) => {
    const { pointA, pointB, distanceMm } = edge!;
    const passes = passesByEdge.get(key) ?? [];
    const standardSec = distanceMm / spec.agvSpeedMmPerSec;
    return {
      key,
      pointA,
      pointB,
      passCount: passes.length,
      congestedSec: sum(passes.map((p) => p.congestedSec)),
      delaySec: sum(passes.map((p) => Math.max(0, p.travelSec - standardSec))),
    };
  });
}
