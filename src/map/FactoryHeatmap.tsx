import { useMemo, useState } from "react";
import { formatSec } from "../lib/format";
import type { EdgeStat, PointStat } from "../types/analysis";
import type { LayoutFile, MapInfo } from "../types/map";
import { buildLayout } from "./buildLayout";
import { edgeLines, equipmentBody, pointPositions, pointTiles, tileLines, viewBoxOf } from "./geometry";
import { HEAT_COLORS, heatColor } from "./heatScale";
import { EdgeHeatLayer } from "./layers/EdgeHeatLayer";
import { EquipmentLayer } from "./layers/EquipmentLayer";
import { LabelLayer } from "./layers/LabelLayer";
import { LineLayer } from "./layers/LineLayer";
import { PanelLayer } from "./layers/PanelLayer";
import { StuckPointLayer } from "./layers/StuckPointLayer";
import { TransferPointLayer } from "./layers/TransferPointLayer";
import { MapStage } from "./MapStage";

type Metric = "congestedSec" | "delaySec" | "passCount";
const METRICS: { id: Metric; label: string; format: (v: number) => string }[] = [
  { id: "congestedSec", label: "渋滞時間", format: formatSec },
  { id: "delaySec", label: "遅れ", format: formatSec },
  { id: "passCount", label: "通過回数", format: (v) => `${v}回` },
];

interface Props {
  map: MapInfo;
  layout: LayoutFile;
  edges: EdgeStat[];
  points: PointStat[];
}

/** 位置と色を計算し、各レイヤーへ渡す唯一の場所 */
export function FactoryHeatmap({ map, layout, edges, points }: Props) {
  const [metricId, setMetricId] = useState<Metric>("congestedSec");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const metric = METRICS.find((m) => m.id === metricId)!;

  // 位置はマップと配置だけで決まるので、指標を変えても計算し直さない
  const geometry = useMemo(() => {
    const { layout: placed, problems } = buildLayout(layout, map);
    const positions = pointPositions(placed, map.pointDistances);
    const lines = edgeLines(map.pointDistances, positions);
    const tiles = pointTiles(positions, map.pointDistances);
    const equipmentAt = new Map(map.equipments.map((e) => [e.pointId, e.id]));
    const transferTiles = tiles.filter((t) => equipmentAt.has(t.id));
    const bodies = transferTiles.map((t) => ({ ...equipmentBody(t), id: equipmentAt.get(t.id)! }));
    return {
      problems, lines, positions, tiles, bodies, equipmentAt,
      viewBox: viewBoxOf([...tiles, ...bodies]),
      whiteLines: [...lines, ...tiles.flatMap((t) => tileLines(t, equipmentAt.has(t.id)))],
      transferPoints: transferTiles.map((t) => ({ id: t.id, ...t.center })),
    };
  }, [map, layout]);

  // 通路と、止まったままのポイント（渋滞時間のときだけ）を、同じ濃淡と順位で比べる
  const places = [
    ...edges.map((e) => ({ key: e.key, name: `${e.a} – ${e.b}`, value: e[metricId] })),
    ...(metricId === "congestedSec" ? points : []).map((p) => ({
      key: `point:${p.pointId}`, name: `${p.pointId} で停止したまま（${p.agvIds.join("、")}）`, value: p.congestedSec,
    })),
  ];
  type Place = (typeof places)[number];
  const max = Math.max(0, ...places.map((p) => p.value));
  const placeByKey = new Map(places.map((p) => [p.key, p]));
  const describe = (p: Place) => `${p.name}：${metric.format(p.value)}`;
  const heatEdges = geometry.lines.map((line) => {
    const place = placeByKey.get(line.key);
    return { ...line, color: heatColor(place?.value ?? 0, max), label: place ? describe(place) : line.key };
  });
  const stuckPoints = points.flatMap(({ pointId, agvIds }) => {
    const place = placeByKey.get(`point:${pointId}`);
    const at = geometry.positions.get(pointId);
    return place && at
      ? [{
          key: place.key, ...at, color: heatColor(place.value, max), label: describe(place), value: metric.format(place.value),
          name: agvIds.length === 1 ? agvIds[0]! : `${agvIds.length}台`,
        }]
      : [];
  });

  const selected = selectedKey ? placeByKey.get(selectedKey) : undefined;
  const ranking = places.filter((p) => p.value > 0).sort((a, b) => b.value - a.value).slice(0, 5);

  return (
    <div className="space-y-3">
      {geometry.problems.length > 0 && (
        <div role="alert" className="rounded bg-amber-50 p-3 text-sm text-amber-900">
          ⚠ layout.json とAPIの情報が合っていません
          <ul className="mt-1 list-disc pl-5">{geometry.problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="表示する指標">
        {METRICS.map((m) => (
          <button
            key={m.id} type="button" aria-pressed={m.id === metricId} onClick={() => setMetricId(m.id)}
            className={`rounded-full border px-4 py-1.5 text-sm ${
              m.id === metricId ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 bg-white text-slate-700"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="text-sm text-slate-600" aria-live="polite">
        {selected ? <strong className="text-slate-900">{describe(selected)}</strong> : "通路や印を選ぶと値を表示します"}
      </p>
      <MapStage viewBox={geometry.viewBox} label={`通路ごとの${metric.label}`}>
        <PanelLayer tiles={geometry.tiles} />
        <EdgeHeatLayer edges={heatEdges} selectedKey={selectedKey} onSelect={setSelectedKey} />
        <LineLayer lines={geometry.whiteLines} />
        <TransferPointLayer points={geometry.transferPoints} />
        <LabelLayer tiles={geometry.tiles} equipmentAt={geometry.equipmentAt} />
        <EquipmentLayer bodies={geometry.bodies} />
        <StuckPointLayer points={stuckPoints} selectedKey={selectedKey} onSelect={setSelectedKey} />
      </MapStage>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
        <span className="flex h-3 w-5 items-center bg-panel"><span className="h-1 w-full bg-panel-line" /></span>なし
        <span className="ml-3">少</span>
        <span className="flex">
          {HEAT_COLORS.map((c) => <span key={c} className="h-3 w-5" style={{ background: c }} />)}
        </span>
        {metric.format(max)}
        {stuckPoints.length > 0 && (
          <span className="ml-3 flex items-center gap-1.5">
            <span className="flex size-4 items-center justify-center rounded-full" style={{ background: HEAT_COLORS[3] }}>
              <span className="size-2.5 rounded-full border border-panel-line bg-agv-body" />
            </span>
            次のポイントに着いていないAGV（停止した時間）
          </span>
        )}
      </div>
      {ranking.length > 0 && (
        <table className="w-full max-w-sm text-sm">
          <caption className="pb-1 text-left font-medium">{metric.label}の上位</caption>
          <tbody>
            {ranking.map((p) => (
              <tr key={p.key} className="border-t border-slate-200">
                <td className="py-1.5">{p.name}</td>
                <td className="py-1.5 text-right tabular-nums">{metric.format(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
