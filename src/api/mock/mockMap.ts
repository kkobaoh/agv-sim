import type { Edge, EdgeDirection, LoadPort, MapInfo, PanelType, PointId } from "../../types/map";

export const MAX_AGV = 8;
export const MAX_EQUIPMENT = 6;
/** ラインの交点の番号。例：2段目の4番目 = 204 */
const pointId = (row: number, no: number): PointId => row * 100 + no;
/** 横1列のポイント */
const rowOf = (row: number) => Array.from({ length: MAX_AGV }, (_, i) => pointId(row, i + 1));
/** 縦1列のポイント（1〜4段目） */
const columnOf = (no: number) => [1, 2, 3, 4].map((row) => pointId(row, no));
/** ポイントが何段目にあるか */
const rowNumberOf = (id: PointId) => Math.floor(id / 100);

const HOME_ROW = 5;
export const STOCKER_IN = pointId(2, 1);
export const STOCKER_OUT = pointId(2, 8);
/** AGVの充電場所（5段目） */
export const homeOf = (agvIndex: number) => pointId(HOME_ROW, agvIndex + 1);

/** 隣の交点へ向かう向き。0=上, 1=右, 2=下, 3=左 */
export function headingOf(from: PointId, to: PointId): number {
  if (rowNumberOf(from) === rowNumberOf(to)) return to > from ? 1 : 3;
  return to > from ? 2 : 0;
}

/** 通路。間隔は不揃い。周回路 + 中央の近道 + AGVごとの充電場所。充電場所だけは往復、ほかは一方通行 */
const EDGES: Edge[] = [
  ...connect(rowOf(1), [4000, 6000, 5000, 6000, 4500, 5500, 4000], "aToB"),
  ...connect(columnOf(8), [5000, 4000, 5000], "aToB"),
  ...connect(rowOf(4).reverse(), [5000, 5000, 5000, 5000, 5000, 5000, 5000], "aToB"),
  ...connect(columnOf(1).reverse(), [4000, 6000, 4000], "aToB"),
  ...connect(columnOf(4), [5000, 5000, 4000], "aToB"),
  ...rowOf(4).flatMap((point, i) => connect([point, homeOf(i)], [3000], "both")),
];

/** 並んだポイントを、順に通路でつなぐ */
function connect(points: PointId[], distancesMm: number[], direction: EdgeDirection): Edge[] {
  return distancesMm.map((distanceMm, i) => {
    const [pointA, pointB] = [points[i]!, points[i + 1]!];
    return { pointA, pointB, angleDeg: headingOf(pointB, pointA) * 90, distanceMm, direction };
  });
}

/** 走れる向きごとの通路。双方向の通路は、行きと帰りの2つになる */
export interface Route { from: PointId; to: PointId; distanceMm: number }

/** モックのAGVが走れる向き */
export const ROUTES: Route[] = EDGES.flatMap(({ pointA, pointB, distanceMm, direction }) => {
  const forward = { from: pointA, to: pointB, distanceMm };
  const backward = { from: pointB, to: pointA, distanceMm };
  return { aToB: [forward], bToA: [backward], both: [forward, backward] }[direction];
});

/** 装置に1つだけある、ロードとアンロードの両方に使うロードポート */
const bothPort = (equipmentId: string, portPointId: PointId, transferHeightMm: number): LoadPort =>
  ({ id: equipmentId, equipmentId, type: "both", pointId: portPointId, transferHeightMm });

/** 見本のマップ。入庫棚は取り出すだけ、出庫棚は入れるだけ。装置のロードポートは1段目に左から並べる */
export function createMockMap(equipmentCount: number): MapInfo {
  const loadPorts: LoadPort[] = [
    { id: "入庫棚", equipmentId: "入庫棚", type: "unload", pointId: STOCKER_IN, transferHeightMm: 800 },
    { id: "出庫棚", equipmentId: "出庫棚", type: "load", pointId: STOCKER_OUT, transferHeightMm: 800 },
    ...Array.from({ length: equipmentCount }, (_, i) => bothPort(`装置${i + 1}`, pointId(1, i + 2), 1200 + (i % 3) * 300)),
  ];
  const pointIds = [...new Set(EDGES.flatMap((e) => [e.pointA, e.pointB]))];
  return {
    points: pointIds.map((id) => ({ id, panelType: panelTypeOf(id, loadPorts) })),
    edges: EDGES,
    loadPorts,
  };
}

/** ロードポートがあれば受け渡し、充電場所は待機、ほかは通常のパネル */
function panelTypeOf(id: PointId, loadPorts: LoadPort[]): PanelType {
  if (loadPorts.some((p) => p.pointId === id)) return "transfer";
  return rowNumberOf(id) === HOME_ROW ? "standby" : "normal";
}
