import type { EdgeStat } from "../../types/analysis";
import type { Timeline } from "../../types/timeline";
import type { Edge, MapInfo } from "../../types/map";
import { edgeKey, keyOfEdge } from "../edgeKey";
import type { AgvSpec } from "../../types/simulation";
import { groupBy, sum } from "../../lib/collections";

/** 通路のキーから距離（mm）を引けるようにする */
export function toDistanceMap(edges: Edge[]): Map<string, number> {
  return new Map(edges.map((e) => [keyOfEdge(e), e.distanceMm]));
}

/** 通路ごとに、通過回数、渋滞時間、標準の走行時間からの遅れを集計する */
export function edgeStats(timeline: Timeline, map: MapInfo, spec: AgvSpec): EdgeStat[] {
  const passesByEdge = groupBy(timeline.passes, (p) => edgeKey(p.from, p.to));
  const edgesByKey = groupBy(map.edges, keyOfEdge);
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
