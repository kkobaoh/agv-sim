import { FactoryHeatmap } from "../map/FactoryHeatmap";
import type { Analysis } from "../types/analysis";
import type { LayoutFile, MapInfo } from "../types/map";
import { AgvActivityChart } from "./AgvActivityChart";
import { EquipmentTable } from "./EquipmentTable";
import { KpiRow } from "./KpiRow";
import { Panel } from "./Panel";
import { ThroughputChart } from "./ThroughputChart";
import { TransportTable } from "./TransportTable";

interface Props {
  analysis: Analysis;
  map: MapInfo;
  layout: LayoutFile;
}

/** 解析の結果をすべて並べる */
export function ResultDashboard({ analysis, map, layout }: Props) {
  return (
    <>
      {analysis.warnings.length > 0 && (
        <details className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <summary className="cursor-pointer">⚠ ログに確認が必要な点が{analysis.warnings.length}件あります</summary>
          <ul className="mt-2 list-disc pl-5">
            {analysis.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </details>
      )}
      <KpiRow analysis={analysis} />
      <div className="grid gap-4 lg:grid-cols-2 *:min-w-0">
        <Panel title="AGV別の時間の内訳"><AgvActivityChart agvs={analysis.agvs} /></Panel>
        <Panel title="完了件数の推移"><ThroughputChart transports={analysis.transports} endSec={analysis.endSec} /></Panel>
      </div>
      <Panel title="通路のヒートマップ"><FactoryHeatmap map={map} layout={layout} edges={analysis.edges} points={analysis.points} /></Panel>
      <Panel title="装置の待ち時間"><EquipmentTable equipments={analysis.equipments} /></Panel>
      <Panel title="搬送履歴"><TransportTable transports={analysis.transports} /></Panel>
    </>
  );
}
