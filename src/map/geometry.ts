import { edgeKey } from "../analysis/edgeStats";
import { sum } from "../lib/collections";
import type { Edge, PointId } from "../types/map";
import type { PointLayout } from "./buildLayout";

export interface DrawPoint { x: number; y: number }
/** 地図の上での、ポイントの位置 */
export type PointPositions = Map<PointId, DrawPoint>;
export interface DrawRect { x: number; y: number; width: number; height: number }
export interface DrawEdge { key: string; x1: number; y1: number; x2: number; y2: number }

/** パネルの一辺の標準の長さ（SVG上）。線や文字の大きさは、これを基準にFlowHubの比率に合わせる */
export const PANEL_SIZE = 100;
/** 地図のまわりの余白 */
const MARGIN = 25;

/** 工場の寸法（mm）をSVGの座標に変換する。縮尺は全体で一定 */
export function pointPositions(layout: PointLayout, edges: Edge[]): PointPositions {
  const scale = PANEL_SIZE / typicalDistance(edges);
  return new Map([...layout].map(([id, p]) => [id, { x: p.x * scale, y: p.y * scale }]));
}

/** 標準的なポイント間隔（中央値、mm） */
function typicalDistance(edges: Edge[]): number {
  const sorted = edges.map((e) => e.distanceMm).sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? PANEL_SIZE;
}

/** 通路を線にする。両端の位置が決まっている通路だけを返す */
export function edgeLines(edges: Edge[], positions: PointPositions): DrawEdge[] {
  return edges.flatMap(({ pointA, pointB }) => {
    const a = positions.get(pointA);
    const b = positions.get(pointB);
    if (!a || !b) return [];
    return [{ key: edgeKey(pointA, pointB), x1: a.x, y1: a.y, x2: b.x, y2: b.y }];
  });
}

/** 文字の幅の目安。半角は全角の半分ほどで数える */
export function textWidth(text: string, fontSize: number): number {
  const lengths = [...text].map((char) => (char.codePointAt(0)! < 0x80 ? 0.56 : 1));
  return sum(lengths) * fontSize;
}

/** すべての四角が、余白つきで収まる表示範囲（SVGのviewBox） */
export function viewBoxOf(rects: DrawRect[]): string {
  if (rects.length === 0) return "0 0 100 100";
  const left = Math.min(...rects.map((r) => r.x)) - MARGIN;
  const top = Math.min(...rects.map((r) => r.y)) - MARGIN;
  const right = Math.max(...rects.map((r) => r.x + r.width)) + MARGIN;
  const bottom = Math.max(...rects.map((r) => r.y + r.height)) + MARGIN;
  return `${left} ${top} ${right - left} ${bottom - top}`;
}
