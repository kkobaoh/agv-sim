import { edgeKey } from "../analysis/edgeStats";
import type { PointDistance } from "../types/map";
import type { PointLayout } from "./buildLayout";

export interface DrawPoint { x: number; y: number }
export interface DrawRect { x: number; y: number; width: number; height: number }
export interface DrawEdge { key: string; x1: number; y1: number; x2: number; y2: number }

/** 標準的なポイント間隔（中央値）を、SVG上でこの長さにする。線や文字の大きさはこれが基準 */
const TYPICAL_LENGTH = 100;
/** 以下の大きさはAPIにないため、見やすさで決めた仮の値 */
const PANEL_WIDTH = 34;
const BODY = { width: 74, height: 92 };
const MARGIN = { x: 110, y: 65 };

/** 工場の寸法（mm）をSVGの座標に変換する。縮尺は全体で一定 */
export function pointPositions(layout: PointLayout, distances: PointDistance[]): Map<string, DrawPoint> {
  const sorted = distances.map((d) => d.distanceMm).sort((a, b) => a - b);
  const scale = TYPICAL_LENGTH / (sorted[Math.floor(sorted.length / 2)] ?? TYPICAL_LENGTH);
  return new Map([...layout].map(([id, p]) => [id, { x: p.x * scale, y: p.y * scale }]));
}

/** 両端の位置が決まっている通路だけを返す */
export function edgeLines(distances: PointDistance[], positions: Map<string, DrawPoint>): DrawEdge[] {
  return distances.flatMap((d) => {
    const a = positions.get(d.from);
    const b = positions.get(d.to);
    return a && b ? [{ key: edgeKey(d.from, d.to), x1: a.x, y1: a.y, x2: b.x, y2: b.y }] : [];
  });
}

/** 通路に沿って張られたパネル。交点のすき間が空かないよう、両端を幅の半分だけ延ばす */
export function panelRect({ x1, y1, x2, y2 }: DrawEdge): DrawRect {
  const half = PANEL_WIDTH / 2;
  return {
    x: Math.min(x1, x2) - half,
    y: Math.min(y1, y2) - half,
    width: Math.abs(x2 - x1) + PANEL_WIDTH,
    height: Math.abs(y2 - y1) + PANEL_WIDTH,
  };
}

/** 受け渡しポイントの下にある装置 */
export const equipmentRect = (p: DrawPoint): DrawRect => ({
  x: p.x - BODY.width / 2, y: p.y - BODY.height / 2, ...BODY,
});

export function viewBoxOf(positions: Iterable<DrawPoint>): string {
  const all = [...positions];
  if (all.length === 0) return "0 0 100 100";
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const x = Math.min(...xs) - MARGIN.x;
  const y = Math.min(...ys) - MARGIN.y;
  return `${x} ${y} ${Math.max(...xs) + MARGIN.x - x} ${Math.max(...ys) + MARGIN.y - y}`;
}
