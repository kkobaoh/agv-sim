import { edgeKey } from "../analysis/edgeStats";
import type { PointDistance } from "../types/map";
import type { PointLayout } from "./buildLayout";

export interface DrawPoint { x: number; y: number }
export interface DrawRect { x: number; y: number; width: number; height: number }
export interface DrawEdge { key: string; x1: number; y1: number; x2: number; y2: number }

/** 標準的なポイント間隔（中央値）を、SVG上でこの長さにする。線や文字の大きさは、これをパネルの一辺とみなしてFlowHubの比率に合わせる */
const TYPICAL_LENGTH = 100;
/** 装置の外形はAPIにないため、見やすさで決めた仮の値 */
const BODY = { inset: 5, extendX: 75, extendY: 40 };
const MARGIN = 25;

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

type Side = "up" | "down" | "left" | "right";

/** ポイントごとの床のパネル。隣のポイントとの真ん中までを1枚とし、間隔が不揃いでもすき間を空けない */
export interface Tile extends DrawRect {
  id: string;
  center: DrawPoint;
  /** 通路が出ている側 */
  sides: Set<Side>;
  /** その先にほかのポイントがある側 */
  facing: Set<Side>;
}

function sideOf(from: DrawPoint, to: DrawPoint): Side {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}

export function pointTiles(positions: Map<string, DrawPoint>, distances: PointDistance[]): Tile[] {
  const passages = new Set(distances.map((d) => edgeKey(d.from, d.to)));
  return [...positions].map(([id, center]) => {
    const half = { up: TYPICAL_LENGTH / 2, down: TYPICAL_LENGTH / 2, left: TYPICAL_LENGTH / 2, right: TYPICAL_LENGTH / 2 };
    const sides = new Set<Side>();
    const facing = new Set<Side>();
    for (const [otherId, other] of positions) {
      if (otherId === id) continue;
      const side = sideOf(center, other);
      const [along, across] = [Math.abs(other.x - center.x), Math.abs(other.y - center.y)].sort((a, b) => b - a) as [number, number];
      if (across < TYPICAL_LENGTH / 2) facing.add(side);
      if (passages.has(edgeKey(id, otherId))) {
        sides.add(side);
        half[side] = along / 2;
      } else if (across < TYPICAL_LENGTH / 2 && !sides.has(side)) {
        // 通路のない隣とは、重ならないところまで
        half[side] = Math.min(half[side], along / 2);
      }
    }
    return {
      id, center, sides, facing,
      x: center.x - half.left, y: center.y - half.up,
      width: half.left + half.right, height: half.up + half.down,
    };
  });
}

/** 白いライン。通路のほかに、FlowHubと同じくパネルいっぱいの十字を引く。行き止まりには停止ライン、受け渡しには何も足さない */
export function tileLines({ id, x, y, width, height, center, sides }: Tile, isTransfer: boolean): DrawEdge[] {
  if (isTransfer) return [];
  if (sides.size === 1) {
    const half = TYPICAL_LENGTH / 4;
    const vertical = sides.has("up") || sides.has("down");
    return [vertical
      ? { key: `${id}:stop`, x1: center.x - half, y1: center.y, x2: center.x + half, y2: center.y }
      : { key: `${id}:stop`, x1: center.x, y1: center.y - half, x2: center.x, y2: center.y + half }];
  }
  return [
    { key: `${id}:h`, x1: x, y1: center.y, x2: x + width, y2: center.y },
    { key: `${id}:v`, x1: center.x, y1: y, x2: center.x, y2: y + height },
  ];
}

/** パネルの下にある装置の外形。ほかのポイントがない側（なければ通路のない側）へはみ出させ、そこに名前の札を置く */
export function equipmentBody(tile: Tile): DrawRect & { labelSide: "top" | "bottom"; labelRight: boolean } {
  const order = ["up", "down", "left", "right"] as const;
  const side = order.find((s) => !tile.facing.has(s)) ?? order.find((s) => !tile.sides.has(s)) ?? "up";
  const extendX = side === "left" || side === "right" ? BODY.extendX : 0;
  const extendY = side === "up" || side === "down" ? BODY.extendY : 0;
  return {
    x: tile.x + BODY.inset - (side === "left" ? extendX : 0),
    y: tile.y + BODY.inset - (side === "up" ? extendY : 0),
    width: tile.width - BODY.inset * 2 + extendX,
    height: tile.height - BODY.inset * 2 + extendY,
    labelSide: side === "down" ? "bottom" : "top",
    labelRight: side === "right",
  };
}

/** 札の幅の目安。半角は全角の半分ほどで数える */
export const textWidth = (text: string, fontSize: number) =>
  [...text].reduce((sum, ch) => sum + (ch.codePointAt(0)! < 0x80 ? 0.56 : 1), 0) * fontSize;

export function viewBoxOf(rects: DrawRect[]): string {
  if (rects.length === 0) return "0 0 100 100";
  const x = Math.min(...rects.map((r) => r.x)) - MARGIN;
  const y = Math.min(...rects.map((r) => r.y)) - MARGIN;
  const right = Math.max(...rects.map((r) => r.x + r.width)) + MARGIN;
  const bottom = Math.max(...rects.map((r) => r.y + r.height)) + MARGIN;
  return `${x} ${y} ${right - x} ${bottom - y}`;
}
