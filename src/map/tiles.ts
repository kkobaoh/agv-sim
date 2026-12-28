import { edgeKey } from "../analysis/edgeStats";
import type { PointDistance } from "../types/map";
import { PANEL_SIZE, type DrawEdge, type DrawPoint, type DrawRect } from "./geometry";

type Side = "up" | "down" | "left" | "right";

/** 上下左右のどこかで隣り合うポイント */
interface Neighbor {
  side: Side;
  distance: number;
  /** 間に通路があるか。なければ、並んでいるだけ */
  hasPassage: boolean;
}

/** ポイントごとの床のパネル */
export interface Tile extends DrawRect {
  id: string;
  /** ポイントの位置。隣との間隔が不揃いなら、四角の真ん中とは限らない */
  center: DrawPoint;
  neighbors: Neighbor[];
}

/** ポイントごとに床のパネルを作る。隣との真ん中までを1枚とし、すき間を空けない */
export function pointTiles(positions: Map<string, DrawPoint>, distances: PointDistance[]): Tile[] {
  const passageKeys = new Set(distances.map((d) => edgeKey(d.from, d.to)));
  return [...positions].map(([id, center]) => createTile(id, center, findNeighbors(id, positions, passageKeys)));
}

/** 隣までの距離から、パネル1枚の大きさを決める */
function createTile(id: string, center: DrawPoint, neighbors: Neighbor[]): Tile {
  const up = lengthToward("up", neighbors);
  const down = lengthToward("down", neighbors);
  const left = lengthToward("left", neighbors);
  const right = lengthToward("right", neighbors);
  return { id, center, neighbors, x: center.x - left, y: center.y - up, width: left + right, height: up + down };
}

/** ポイントからパネルの端までの長さ。通路のない隣とは、重ならないところまでにする */
function lengthToward(side: Side, neighbors: Neighbor[]): number {
  const onSide = neighbors.filter((n) => n.side === side);
  const connected = onSide.find((n) => n.hasPassage);
  if (connected) return connected.distance / 2;
  return Math.min(PANEL_SIZE / 2, ...onSide.map((n) => n.distance / 2));
}

/** 通路でつながっているか、上下左右にまっすぐ並んでいるポイントを集める */
function findNeighbors(id: string, positions: Map<string, DrawPoint>, passageKeys: Set<string>): Neighbor[] {
  const center = positions.get(id)!;
  return [...positions]
    .filter(([otherId]) => otherId !== id)
    .map(([otherId, other]) => ({ ...directionTo(center, other), hasPassage: passageKeys.has(edgeKey(id, otherId)) }))
    .filter((n) => n.hasPassage || n.offLine < PANEL_SIZE / 2);
}

/** 相手がどの側に、どれだけ離れているか。offLine は、まっすぐ並んだ位置からのずれ */
function directionTo(from: DrawPoint, to: DrawPoint): { side: Side; distance: number; offLine: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) {
    return { side: dx > 0 ? "right" : "left", distance: Math.abs(dx), offLine: Math.abs(dy) };
  }
  return { side: dy > 0 ? "down" : "up", distance: Math.abs(dy), offLine: Math.abs(dx) };
}

/** パネルの中に引く白いライン。受け渡しは穴を描くので引かない。行き止まりは停止ライン、ほかは十字 */
export function tileLines(tile: Tile, isTransfer: boolean): DrawEdge[] {
  if (isTransfer) return [];
  const connected = tile.neighbors.filter((n) => n.hasPassage);
  return connected.length === 1 ? [stopLine(tile, connected[0]!.side)] : crossLines(tile);
}

/** 行き止まりの停止ライン。通路が来る向きと直角に引く */
function stopLine({ id, center }: Tile, passageSide: Side): DrawEdge {
  const half = PANEL_SIZE / 4;
  if (passageSide === "up" || passageSide === "down") {
    return { key: `${id}:stop`, x1: center.x - half, y1: center.y, x2: center.x + half, y2: center.y };
  }
  return { key: `${id}:stop`, x1: center.x, y1: center.y - half, x2: center.x, y2: center.y + half };
}

/** パネルの端から端までの十字 */
function crossLines({ id, center, x, y, width, height }: Tile): DrawEdge[] {
  return [
    { key: `${id}:h`, x1: x, y1: center.y, x2: x + width, y2: center.y },
    { key: `${id}:v`, x1: center.x, y1: y, x2: center.x, y2: y + height },
  ];
}
