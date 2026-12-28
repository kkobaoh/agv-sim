import { edgeKey } from "../analysis/edgeStats";
import type { PointDistance } from "../types/map";
import type { PointLayout } from "./buildLayout";

export interface DrawPoint { x: number; y: number }
export interface DrawRect { x: number; y: number; width: number; height: number }
export interface DrawEdge { key: string; x1: number; y1: number; x2: number; y2: number }

/** パネルの一辺の標準の長さ（SVG上）。線や文字の大きさは、これを基準にFlowHubの比率に合わせる */
export const PANEL_SIZE = 100;
/** 地図のまわりの余白 */
const MARGIN = 25;

/** 工場の寸法（mm）をSVGの座標に変換する。縮尺は全体で一定 */
export function pointPositions(layout: PointLayout, distances: PointDistance[]): Map<string, DrawPoint> {
  const scale = PANEL_SIZE / typicalDistance(distances);
  return new Map([...layout].map(([id, p]) => [id, { x: p.x * scale, y: p.y * scale }]));
}

/** 標準的なポイント間隔（中央値、mm） */
function typicalDistance(distances: PointDistance[]): number {
  const sorted = distances.map((d) => d.distanceMm).sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? PANEL_SIZE;
}

/** 通路を線にする。両端の位置が決まっている通路だけを返す */
export function edgeLines(distances: PointDistance[], positions: Map<string, DrawPoint>): DrawEdge[] {
  return distances.flatMap((d) => {
    const from = positions.get(d.from);
    const to = positions.get(d.to);
    if (!from || !to) return [];
    return [{ key: edgeKey(d.from, d.to), x1: from.x, y1: from.y, x2: to.x, y2: to.y }];
  });
}

/** 文字の幅の目安。半角は全角の半分ほどで数える */
export function textWidth(text: string, fontSize: number): number {
  const lengths = [...text].map((char) => (char.codePointAt(0)! < 0x80 ? 0.56 : 1));
  return lengths.reduce((sum, length) => sum + length, 0) * fontSize;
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
