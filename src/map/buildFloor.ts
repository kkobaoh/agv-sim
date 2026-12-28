import type { LayoutFile, MapInfo } from "../types/map";
import { buildLayout, type PointLayout } from "./buildLayout";
import { equipmentBody, type EquipmentBody } from "./equipmentBody";
import { edgeLines, pointPositions, viewBoxOf, type DrawEdge, type DrawPoint } from "./geometry";
import { pointTiles, tileLines, type Tile } from "./tiles";

/** 床の形。マップと配置だけで決まり、解析の結果には左右されない */
export interface Floor {
  viewBox: string;
  positions: Map<string, DrawPoint>;
  tiles: Tile[];
  passages: DrawEdge[];
  /** 通路のラインと、パネルごとの十字や停止ライン */
  whiteLines: DrawEdge[];
  /** 装置のあるパネル */
  transferTiles: Tile[];
  equipmentBodies: EquipmentBody[];
}

/** 配置を読み取り、床の形にする。problems は配置とAPIの食い違い */
export function buildFloor(map: MapInfo, layoutFile: LayoutFile): { floor: Floor; problems: string[] } {
  const { layout, problems } = buildLayout(layoutFile, map);
  return { floor: drawFloor(map, layout), problems };
}

/** 決まった位置から、床に描く形をすべて求める */
function drawFloor(map: MapInfo, layout: PointLayout): Floor {
  const positions = pointPositions(layout, map.pointDistances);
  const passages = edgeLines(map.pointDistances, positions);
  const tiles = pointTiles(positions, map.pointDistances);
  const equipmentAt = new Map(map.equipments.map((e) => [e.pointId, e.id]));
  const transferTiles = tiles.filter((t) => equipmentAt.has(t.id));
  const equipmentBodies = transferTiles.map((t) => equipmentBody(equipmentAt.get(t.id)!, t));
  return {
    viewBox: viewBoxOf([...tiles, ...equipmentBodies]),
    positions,
    tiles,
    passages,
    whiteLines: [...passages, ...tiles.flatMap((t) => tileLines(t, equipmentAt.has(t.id)))],
    transferTiles,
    equipmentBodies,
  };
}
