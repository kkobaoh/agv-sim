import { edgeKey, toDistanceMap } from "../analysis/edgeStats";
import type { LayoutFile, MapInfo } from "../types/map";

/** ポイントの位置（mm）。表示専用で、解析には使わない */
export type PointLayout = Map<string, { x: number; y: number }>;

/** 一周したときの位置のずれを、ここまでは測定誤差とみなす */
const TOLERANCE_MM = 100;

/** ラインの向きとAPIの距離から、各ポイントの位置を決める。矛盾は problems に入れる */
export function buildLayout(file: LayoutFile, map: MapInfo): { layout: PointLayout; problems: string[] } {
  const distances = toDistanceMap(map.pointDistances);
  const problems: string[] = [];
  const known = new Set(map.pointIds);
  const neighbors = new Map<string, { to: string; dx: number; dy: number }[]>();
  const connect = (from: string, to: string, dx: number, dy: number) =>
    neighbors.set(from, [...(neighbors.get(from) ?? []), { to, dx, dy }]);

  const written = new Set<string>();
  for (const { direction, points } of file.lines) {
    points.slice(1).forEach((to, i) => {
      const from = points[i]!;
      const distance = distances.get(edgeKey(from, to));
      if (distance === undefined) {
        problems.push(`${from}–${to}：APIに距離がありません`);
        return;
      }
      written.add(edgeKey(from, to));
      const [dx, dy] = direction === "right" ? [distance, 0] : [0, distance];
      connect(from, to, dx, dy);
      connect(to, from, -dx, -dy);
    });
  }
  for (const d of map.pointDistances) {
    if (!written.has(edgeKey(d.from, d.to))) problems.push(`${d.from}–${d.to}：layout.json にありません`);
  }

  // 最初のポイントから、つながりをたどって位置を決める
  const layout: PointLayout = new Map();
  const start = file.lines[0]?.points[0];
  const queue = start !== undefined && known.has(start) ? [start] : [];
  if (queue[0]) layout.set(queue[0], { x: 0, y: 0 });
  const mismatched = new Set<string>();
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    const base = layout.get(id)!;
    for (const { to, dx, dy } of neighbors.get(id) ?? []) {
      const position = { x: base.x + dx, y: base.y + dy };
      const placed = layout.get(to);
      if (!placed) {
        layout.set(to, position);
        queue.push(to);
      } else if (Math.hypot(placed.x - position.x, placed.y - position.y) > TOLERANCE_MM) {
        const key = edgeKey(id, to);
        if (!mismatched.has(key)) problems.push(`${id}–${to}：一周したときに位置が合いません（向きか距離の間違い）`);
        mismatched.add(key);
      }
    }
  }
  const unplaced = map.pointIds.filter((id) => !layout.has(id));
  if (unplaced.length > 0) problems.push(`位置が決まらないポイント：${unplaced.join("、")}`);
  return { layout, problems };
}
