import { edgeKey, toDistanceMap } from "../analysis/edgeStats";
import type { LayoutFile, MapInfo } from "../types/map";

/** ポイントの位置（mm）。表示専用で、解析には使わない */
export type PointLayout = Map<string, { x: number; y: number }>;

/** 隣り合う2点。toは、fromから右へdx、下へdyの位置にある */
interface Link { from: string; to: string; dx: number; dy: number }

/** 一周したときの位置のずれを、ここまでは測定誤差とみなす */
const TOLERANCE_MM = 100;

/** ラインの向きとAPIの距離から、各ポイントの位置を決める。矛盾は problems に入れる */
export function buildLayout(file: LayoutFile, map: MapInfo): { layout: PointLayout; problems: string[] } {
  const distances = toDistanceMap(map.pointDistances);
  const problems = new Set<string>();

  const links: Link[] = [];
  for (const { direction, points } of file.lines) {
    points.slice(1).forEach((to, i) => {
      const from = points[i]!;
      const distance = distances.get(edgeKey(from, to));
      if (distance === undefined) problems.add(`${from}–${to}：APIに距離がありません`);
      else links.push({ from, to, dx: direction === "right" ? distance : 0, dy: direction === "down" ? distance : 0 });
    });
  }
  const written = new Set(links.map((l) => edgeKey(l.from, l.to)));
  for (const { from, to } of map.pointDistances) {
    if (!written.has(edgeKey(from, to))) problems.add(`${from}–${to}：layout.json にありません`);
  }

  const layout = placePoints(links);
  for (const { from, to, dx, dy } of links) {
    const a = layout.get(from);
    const b = layout.get(to);
    if (a && b && Math.hypot(a.x + dx - b.x, a.y + dy - b.y) > TOLERANCE_MM) {
      problems.add(`${from}–${to}：一周したときに位置が合いません（向きか距離の間違い）`);
    }
  }
  const unplaced = map.pointIds.filter((id) => !layout.has(id));
  if (unplaced.length > 0) problems.add(`位置が決まらないポイント：${unplaced.join("、")}`);
  return { layout, problems: [...problems] };
}

/** 最初のポイントを原点にして、つながりを近い順にたどる */
function placePoints(links: Link[]): PointLayout {
  const layout: PointLayout = new Map();
  if (links[0]) layout.set(links[0].from, { x: 0, y: 0 });
  // Mapは、たどっている途中に足したポイントも、続けてたどる
  for (const [id, { x, y }] of layout) {
    for (const { from, to, dx, dy } of links) {
      if (from === id && !layout.has(to)) layout.set(to, { x: x + dx, y: y + dy });
      if (to === id && !layout.has(from)) layout.set(from, { x: x - dx, y: y - dy });
    }
  }
  return layout;
}
