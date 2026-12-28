import { useMemo, useState } from "react";
import type { EdgeStat, PointStat } from "../types/analysis";
import type { LayoutFile, MapInfo } from "../types/map";
import { buildFloor } from "./buildFloor";
import { HeatLegend, LayoutProblems, MetricButtons, RankingTable } from "./HeatmapParts";
import { colorPassages, heatPlaces, locateStuckPoints, maxValue, METRICS, topPlaces } from "./heatPlaces";
import { EdgeHeatLayer } from "./layers/EdgeHeatLayer";
import { EquipmentLayer } from "./layers/EquipmentLayer";
import { LabelLayer } from "./layers/LabelLayer";
import { LineLayer } from "./layers/LineLayer";
import { PanelLayer } from "./layers/PanelLayer";
import { StuckPointLayer } from "./layers/StuckPointLayer";
import { TransferPointLayer } from "./layers/TransferPointLayer";
import { MapStage } from "./MapStage";

interface Props {
  map: MapInfo;
  layout: LayoutFile;
  edges: EdgeStat[];
  points: PointStat[];
}

/** 混雑した場所を地図に示す。計算は buildFloor（床の形）と heatPlaces（色と値）が受け持つ */
export function FactoryHeatmap({ map, layout, edges, points }: Props) {
  const [metric, setMetric] = useState(METRICS[0]!);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  // 床の形は指標を変えても同じなので、計算し直さない
  const { floor, problems } = useMemo(() => buildFloor(map, layout), [map, layout]);
  const places = heatPlaces(edges, points, metric);
  const stuckPoints = locateStuckPoints(points, places, floor.positions);
  const selected = places.find((p) => p.key === selectedKey);

  return (
    <div className="space-y-3">
      <LayoutProblems problems={problems} />
      <MetricButtons current={metric} onChange={setMetric} />
      <p className="text-sm text-slate-600" aria-live="polite">
        {selected ? <strong className="text-slate-900">{selected.label}</strong> : "通路や印を選ぶと値を表示します"}
      </p>
      <MapStage viewBox={floor.viewBox} label={`通路ごとの${metric.label}`}>
        <PanelLayer tiles={floor.tiles} />
        <EdgeHeatLayer edges={colorPassages(floor.passages, places)} selectedKey={selectedKey} onSelect={setSelectedKey} />
        <LineLayer lines={floor.whiteLines} />
        <TransferPointLayer tiles={floor.transferTiles} />
        <LabelLayer tiles={floor.tiles} transferTiles={floor.transferTiles} />
        <EquipmentLayer bodies={floor.equipmentBodies} />
        <StuckPointLayer points={stuckPoints} selectedKey={selectedKey} onSelect={setSelectedKey} />
      </MapStage>
      <HeatLegend maxText={metric.format(maxValue(places))} showStuck={stuckPoints.length > 0} />
      <RankingTable title={`${metric.label}の上位`} places={topPlaces(places)} />
    </div>
  );
}
