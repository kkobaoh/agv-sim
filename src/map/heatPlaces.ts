import { formatSec } from "../lib/format";
import type { EdgeStat, PointStat } from "../types/analysis";
import type { DrawEdge, PointPositions } from "./geometry";
import { heatColor, NO_DATA_COLOR } from "./heatScale";
import type { HeatEdge } from "./layers/EdgeHeatLayer";
import type { StuckPoint } from "./layers/StuckPointLayer";

/** 地図に出せる指標 */
export interface Metric {
  id: "congestedSec" | "delaySec" | "passCount";
  label: string;
  format: (value: number) => string;
}

export const METRICS: Metric[] = [
  { id: "congestedSec", label: "渋滞時間", format: formatSec },
  { id: "delaySec", label: "遅れ", format: formatSec },
  { id: "passCount", label: "通過回数", format: (v) => `${v}回` },
];

/** 地図で値を示す場所。通路か、AGVが止まったままのポイント */
interface Place {
  key: string;
  name: string;
  value: number;
}

/** 色と、画面に出す文を付けた場所 */
export interface HeatPlace extends Place {
  color: string;
  valueText: string;
  /** 「名前：値」 */
  label: string;
}

/** 通路とポイントを同じ濃淡で比べられるように、色と文を付ける。いちばん大きい値が、いちばん明るい色になる */
export function heatPlaces(edges: EdgeStat[], points: PointStat[], metric: Metric): HeatPlace[] {
  const places = listPlaces(edges, points, metric);
  const max = maxValue(places);
  return places.map((place) => ({
    ...place,
    color: heatColor(place.value, max),
    valueText: metric.format(place.value),
    label: `${place.name}：${metric.format(place.value)}`,
  }));
}

/** 値を示す場所を並べる。止まったままのポイントは、渋滞時間のときだけ入れる */
function listPlaces(edges: EdgeStat[], points: PointStat[], metric: Metric): Place[] {
  const edgePlaces = edges.map((e) => ({ key: e.key, name: `${e.pointA} – ${e.pointB}`, value: e[metric.id] }));
  if (metric.id !== "congestedSec") return edgePlaces;
  const pointPlaces = points.map((p) => ({
    key: pointKey(p),
    name: `${p.pointId} で停止したまま（${p.agvIds.join("、")}）`,
    value: p.congestedSec,
  }));
  return [...edgePlaces, ...pointPlaces];
}

/** 通路のキーと重ならない、ポイントのキー */
const pointKey = (point: PointStat) => `point:${point.pointId}`;

/** いちばん大きい値。場所がなければ0 */
export const maxValue = (places: Place[]) => Math.max(0, ...places.map((p) => p.value));

/** 値の大きい順に5か所。0の場所は出さない */
export function topPlaces(places: HeatPlace[]): HeatPlace[] {
  return places.filter((p) => p.value > 0).sort((a, b) => b.value - a.value).slice(0, 5);
}

/** 通路の線に、色と説明を付ける */
export function colorPassages(passages: DrawEdge[], places: HeatPlace[]): HeatEdge[] {
  const placeByKey = new Map(places.map((p) => [p.key, p]));
  return passages.map((passage) => {
    const place = placeByKey.get(passage.key);
    return { ...passage, color: place?.color ?? NO_DATA_COLOR, label: place?.label ?? passage.key };
  });
}

/** 止まったままのAGVの印を、地図の上に置く。位置が決まらないポイントは出さない */
export function locateStuckPoints(points: PointStat[], places: HeatPlace[], positions: PointPositions): StuckPoint[] {
  return points.flatMap((point) => {
    const place = places.find((p) => p.key === pointKey(point));
    const position = positions.get(point.pointId);
    return place && position ? [{ ...place, ...position, agvName: agvNameOf(point.agvIds) }] : [];
  });
}

/** 印の中に書く名前。1台ならID、複数なら台数 */
const agvNameOf = (agvIds: string[]) => (agvIds.length === 1 ? agvIds[0]! : `${agvIds.length}台`);
