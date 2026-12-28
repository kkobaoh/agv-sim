import { formatPercent, formatSec } from "../lib/format";
import type { Analysis } from "../types/analysis";
import { KpiCard } from "./KpiCard";

/** 合計 */
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
/** 割合を％の文にする。全体が0なら「—」 */
const ratio = (part: number, whole: number) => (whole > 0 ? formatPercent(part / whole) : "—");

/** 全体の成績（完了件数、平均搬送時間、空走行率、渋滞の割合） */
export function KpiRow({ analysis }: { analysis: Analysis }) {
  const { agvs, transports, endSec } = analysis;
  const times = transports.map((t) => t.droppedOffSec - t.pickedUpSec);
  const empty = sum(agvs.map((a) => a.emptyDistanceMm));
  const loaded = sum(agvs.map((a) => a.loadedDistanceMm));
  const congested = sum(agvs.map((a) => a.secByActivity.congested));
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiCard label="完了した搬送" value={`${transports.length}件`} note={`未対応の装置要求 ${analysis.openRequests}件`} />
      <KpiCard
        label="平均搬送時間" value={times.length ? formatSec(sum(times) / times.length) : "—"}
        note={times.length ? `最大 ${formatSec(Math.max(...times))}` : undefined}
      />
      <KpiCard label="空走行率" value={ratio(empty, empty + loaded)} note="ワークなしの走行距離の割合" />
      <KpiCard label="渋滞の割合" value={ratio(congested, endSec * agvs.length)} note={`全AGVの合計 ${formatSec(congested)}`} />
    </div>
  );
}
