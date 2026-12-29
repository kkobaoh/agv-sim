import { ACTIVITY_STYLES } from "../lib/activity";
import { formatPercent, formatSec } from "../lib/format";
import { sum } from "../lib/collections";
import type { AgvStat } from "../types/analysis";

/** AGVごとの時間の内訳（100%積み上げ棒）と、その数値の表 */
export function AgvActivityChart({ agvs }: { agvs: AgvStat[] }) {
  /** すべての行動の合計時間 */
  const total = (a: AgvStat) => sum(Object.values(a.secByActivity));
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
        {ACTIVITY_STYLES.map((a) => (
          <li key={a.id} className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm" style={{ background: a.color }} />{a.label}
          </li>
        ))}
      </ul>
      <div className="space-y-2">
        {agvs.map((agv) => (
          <div key={agv.agvId} className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-sm">{agv.agvId}</span>
            <div className="flex h-5 flex-1 gap-0.5">
              {ACTIVITY_STYLES.filter((a) => agv.secByActivity[a.id] > 0).map((a) => {
                const sec = agv.secByActivity[a.id];
                return (
                  <div
                    key={a.id} className="min-w-px basis-0 last:rounded-r"
                    style={{ flexGrow: sec, background: a.color }}
                    title={`${agv.agvId} ${a.label}：${formatSec(sec)}（${formatPercent(sec / total(agv))}）`}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-slate-600">数値で見る</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full whitespace-nowrap text-right tabular-nums">
            <thead>
              <tr className="text-slate-600">
                <th className="p-1.5 text-left font-normal">AGV</th>
                {ACTIVITY_STYLES.map((a) => <th key={a.id} className="p-1.5 font-normal">{a.label}</th>)}
                <th className="p-1.5 font-normal">目的地変更</th>
              </tr>
            </thead>
            <tbody>
              {agvs.map((agv) => (
                <tr key={agv.agvId} className="border-t border-slate-200">
                  <td className="p-1.5 text-left">{agv.agvId}</td>
                  {ACTIVITY_STYLES.map((a) => <td key={a.id} className="p-1.5">{formatSec(agv.secByActivity[a.id])}</td>)}
                  <td className="p-1.5">{agv.goalChanges}回</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
