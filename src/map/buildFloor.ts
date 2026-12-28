import type { MapInfo } from "../types/map";
import { buildLayout, type PointLayout } from "./buildLayout";
import { edgeLines, pointPositions, viewBoxOf, type DrawEdge, type PointPositions } from "./geometry";
import { loadPortBody, type LoadPortBody } from "./loadPortBody";
import { pointTiles, tileLines, type Tile } from "./tiles";

/** 床の形。マップだけで決まり、解析の結果には左右されない */
export interface Floor {
  viewBox: string;
  positions: PointPositions;
  tiles: Tile[];
  passages: DrawEdge[];
  /** 通路のラインと、パネルごとの十字や停止ライン */
  whiteLines: DrawEdge[];
  loadPortBodies: LoadPortBody[];
}

/** マップを床の形にする。problems はマップの中の矛盾 */
export function buildFloor(map: MapInfo): { floor: Floor; problems: string[] } {
  const { layout, problems } = buildLayout(map);
  return { floor: drawFloor(map, layout), problems };
}

/** 決まった位置から、床に描く形をすべて求める */
function drawFloor(map: MapInfo, layout: PointLayout): Floor {
  const positions = pointPositions(layout, map.edges);
  const passages = edgeLines(map.edges, positions);
  const tiles = pointTiles(map, positions);
  const loadPortBodies = map.loadPorts.flatMap(({ id, pointId }) => {
    const tile = tiles.find((t) => t.id === pointId);
    return tile ? [loadPortBody(id, tile)] : [];
  });
  return {
    viewBox: viewBoxOf([...tiles, ...loadPortBodies]),
    positions,
    tiles,
    passages,
    whiteLines: [...passages, ...tiles.flatMap(tileLines)],
    loadPortBodies,
  };
}
