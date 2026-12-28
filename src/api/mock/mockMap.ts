import type { Equipment, MapInfo, PointDistance } from "../../types/map";

export const MAX_AGV = 8;
export const MAX_EQUIPMENT = 6;
/** ラインの交点のID。例：2段目の4番目 = "204" */
const pointId = (row: number, no: number) => `${row}${String(no).padStart(2, "0")}`;
/** 横1列のポイント */
const rowOf = (row: number) => Array.from({ length: MAX_AGV }, (_, i) => pointId(row, i + 1));
/** 縦1列のポイント（1〜4段目） */
const columnOf = (no: number) => [1, 2, 3, 4].map((row) => pointId(row, no));

export const STOCKER_IN = pointId(2, 1);
export const STOCKER_OUT = pointId(2, 8);
/** AGVの充電場所（5段目） */
export const homeOf = (agvIndex: number) => pointId(5, agvIndex + 1);

/** パネルが張られた通路。間隔は不揃い。周回路 + 中央の近道 + AGVごとの充電場所 */
const PASSAGES: PointDistance[] = [];
/** 並んだポイントの間に、通路を順に足す */
const addLine = (points: string[], distancesMm: number[]) =>
  distancesMm.forEach((distanceMm, i) => PASSAGES.push({ from: points[i]!, to: points[i + 1]!, distanceMm }));
addLine(rowOf(1), [4000, 6000, 5000, 6000, 4500, 5500, 4000]);
addLine(columnOf(8), [5000, 4000, 5000]);
addLine(rowOf(4).reverse(), [5000, 5000, 5000, 5000, 5000, 5000, 5000]);
addLine(columnOf(1).reverse(), [4000, 6000, 4000]);
addLine(columnOf(4), [5000, 5000, 4000]);
rowOf(4).forEach((point, i) => addLine([point, homeOf(i)], [3000]));

/** モックのAGVが走れる向き。充電場所だけは往復、ほかは一方通行 */
export const ROUTES: PointDistance[] = PASSAGES.flatMap((p) =>
  p.to.startsWith("5") ? [p, { ...p, from: p.to, to: p.from }] : [p],
);

/** 隣の交点へ向かう向き。0=上, 1=右, 2=下, 3=左 */
export function headingOf(from: string, to: string): number {
  if (from[0] === to[0]) return Number(to) > Number(from) ? 1 : 3;
  return Number(to) > Number(from) ? 2 : 0;
}

/** 見本のマップ。装置は1段目に左から並べる */
export function createMockMap(equipmentCount: number): MapInfo {
  const equipments: Equipment[] = [
    { id: "入庫棚", pointId: STOCKER_IN, transferHeightMm: 800 },
    { id: "出庫棚", pointId: STOCKER_OUT, transferHeightMm: 800 },
    ...Array.from({ length: equipmentCount }, (_, i) => ({
      id: `装置${i + 1}`, pointId: pointId(1, i + 2), transferHeightMm: 1200 + (i % 3) * 300,
    })),
  ];
  return {
    pointIds: [...new Set(PASSAGES.flatMap((p) => [p.from, p.to]))],
    pointDistances: PASSAGES,
    equipments,
  };
}
