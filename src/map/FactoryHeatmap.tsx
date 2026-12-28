import { useMemo, useState } from "react";
import { formatSec } from "../lib/format";
import type { EdgeStat } from "../types/analysis";
import type { LayoutFile, MapInfo } from "../types/map";
import { buildLayout } from "./buildLayout";
import { edgeLines, equipmentRect, panelRect, pointPositions, viewBoxOf } from "./geometry";
import { HEAT_COLORS, heatColor } from "./heatScale";
import { EdgeHeatLayer } from "./layers/EdgeHeatLayer";
import { EquipmentLayer } from "./layers/EquipmentLayer";
import { LabelLayer } from "./layers/LabelLayer";
import { LineLayer } from "./layers/LineLayer";
import { PanelLayer } from "./layers/PanelLayer";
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
}

/** 位置と色を計算し、各レイヤーへ渡す唯一の場所 */
export function FactoryHeatmap({ map, layout, edges }: Props) {
  const [metricId, setMetricId] = useState<Metric>("congestedSec");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const metric = METRICS.find((m) => m.id === metricId)!;

  // 位置はマップと配置だけで決まるので、指標を変えても計算し直さない
  const geometry = useMemo(() => {
    const { layout: placed, problems } = buildLayout(layout, map);
    const positions = pointPositions(placed, map.pointDistances);
    const lines = edgeLines(map.pointDistances, positions);
    const equipmentAt = new Map(map.equipments.map((e) => [e.pointId, e.id]));
    const points = [...positions].map(([id, p]) => ({
      id, ...p,
      equipmentId: equipmentAt.get(id) ?? null,
      hasPathAbove: lines.some((l) => l.x1 === p.x && l.x2 === p.x && Math.max(l.y1, l.y2) === p.y),
    }));
    const transferPoints = points.filter((p) => p.equipmentId);
    return {
      problems, lines, points, transferPoints,
      viewBox: viewBoxOf(positions.values()),
      panels: lines.map(panelRect),
      bodies: transferPoints.map((p) => ({ id: p.id, ...equipmentRect(p) })),
    };
  }, [map, layout]);

  const max = Math.max(0, ...edges.map((e) => e[metricId]));
  const statByKey = useMemo(() => new Map(edges.map((e) => [e.key, e])), [edges]);
  const describe = (e: EdgeStat) => `${e.a} – ${e.b}：${metric.format(e[metricId])}`;
  const heatEdges = geometry.lines.map((line) => {
    const stat = statByKey.get(line.key);
    return { ...line, color: heatColor(stat?.[metricId] ?? 0, max), label: stat ? describe(stat) : line.key };
  });

  const selected = selectedKey ? statByKey.get(selectedKey) : undefined;
  const ranking = [...edges].filter((e) => e[metricId] > 0).sort((a, b) => b[metricId] - a[metricId]).slice(0, 5);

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
        {selected ? <strong className="text-slate-900">{describe(selected)}</strong> : "通路を選ぶと値を表示します"}
      </p>
      <MapStage viewBox={geometry.viewBox} label={`通路ごとの${metric.label}`}>
        <EquipmentLayer bodies={geometry.bodies} />
        <PanelLayer panels={geometry.panels} />
        <EdgeHeatLayer edges={heatEdges} selectedKey={selectedKey} onSelect={setSelectedKey} />
        <LineLayer lines={geometry.lines} />
        <TransferPointLayer points={geometry.transferPoints} />
        <LabelLayer points={geometry.points} />
      </MapStage>
      <div className="flex items-center gap-2 text-xs text-slate-600">
        <span className="flex h-3 w-5 items-center bg-zinc-900"><span className="h-0.5 w-full bg-white" /></span>なし
        <span className="ml-3">少</span>
        <span className="flex">
          {HEAT_COLORS.map((c) => <span key={c} className="h-3 w-5" style={{ background: c }} />)}
        </span>
        {metric.format(max)}
      </div>
      {ranking.length > 0 && (
        <table className="w-full max-w-sm text-sm">
          <caption className="pb-1 text-left font-medium">{metric.label}の上位</caption>
          <tbody>
            {ranking.map((e) => (
              <tr key={e.key} className="border-t border-slate-200">
                <td className="py-1.5">{e.a} – {e.b}</td>
                <td className="py-1.5 text-right tabular-nums">{metric.format(e[metricId])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
