import type { EdgeStat, Pass } from "../types/analysis";
import type { PointDistance } from "../types/map";

/** 向きを区別しない通路のキー */
export const edgeKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** 通路のキーから距離（mm）を引けるようにする */
export function toDistanceMap(distances: PointDistance[]): Map<string, number> {
  return new Map(distances.map((d) => [edgeKey(d.from, d.to), d.distanceMm]));
}

/** 通路ごとに、通過回数、渋滞時間、標準の走行時間からの遅れを集計する */
export function edgeStats(
  passes: Pass[], distances: PointDistance[], speedMmPerSec: number,
): { edges: EdgeStat[]; warnings: string[] } {
  const distanceMap = toDistanceMap(distances);
  const stats = new Map<string, EdgeStat>();
  for (const d of distances) {
    const key = edgeKey(d.from, d.to);
    if (!stats.has(key)) {
      stats.set(key, { key, a: d.from, b: d.to, passCount: 0, congestedSec: 0, delaySec: 0 });
    }
  }

  const warnings: string[] = [];
  for (const p of passes) {
    const stat = stats.get(edgeKey(p.from, p.to));
    if (!stat) {
      warnings.push(
        `${p.agvId}: ${p.from}→${p.to} は隣り合っていません（${Math.round(p.arriveSec)}秒、移動ログの抜けの可能性）`,
      );
      continue;
    }
    const standardSec = distanceMap.get(stat.key)! / speedMmPerSec;
    stat.passCount += 1;
    stat.congestedSec += p.congestedSec;
    stat.delaySec += Math.max(0, p.travelSec - standardSec);
  }
  return { edges: [...stats.values()], warnings };
}
