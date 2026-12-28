import { formatPercent, formatSec } from "../lib/format";
import type { Summary } from "../types/analysis";
import { KpiCard } from "./KpiCard";

/** 値がないときは「—」を出す */
const orDash = (value: number | null, format: (value: number) => string) => (value === null ? "—" : format(value));

/** 全体の成績（完了件数、平均搬送時間、空走行率、渋滞の割合） */
export function KpiRow({ summary }: { summary: Summary }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiCard label="完了した搬送" value={`${summary.transportCount}件`} note={`未対応の装置要求 ${summary.openRequestCount}件`} />
      <KpiCard
        label="平均搬送時間" value={orDash(summary.avgTransportSec, formatSec)}
        note={summary.maxTransportSec === null ? undefined : `最大 ${formatSec(summary.maxTransportSec)}`}
      />
      <KpiCard label="空走行率" value={orDash(summary.emptyRunRatio, formatPercent)} note="ワークなしの走行距離の割合" />
      <KpiCard label="渋滞の割合" value={orDash(summary.congestedRatio, formatPercent)} note={`全AGVの合計 ${formatSec(summary.congestedSec)}`} />
    </div>
  );
}
