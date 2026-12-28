import { HEAT_COLORS } from "./heatScale";
import { METRICS, type HeatPlace, type Metric } from "./heatPlaces";

/** 配置とAPIの食い違いの警告。なければ何も出さない */
export function LayoutProblems({ problems }: { problems: string[] }) {
  if (problems.length === 0) return null;
  return (
    <div role="alert" className="rounded bg-amber-50 p-3 text-sm text-amber-900">
      ⚠ layout.json とAPIの情報が合っていません
      <ul className="mt-1 list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
    </div>
  );
}

/** 指標を切り替えるボタン */
export function MetricButtons({ current, onChange }: { current: Metric; onChange: (metric: Metric) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="表示する指標">
      {METRICS.map((metric) => (
        <button
          key={metric.id}
          type="button"
          aria-pressed={metric === current}
          onClick={() => onChange(metric)}
          className={`rounded-full border px-4 py-1.5 text-sm ${
            metric === current ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 bg-white text-slate-700"
          }`}
        >
          {metric.label}
        </button>
      ))}
    </div>
  );
}

/** 色の凡例 */
export function HeatLegend({ maxText, showStuck }: { maxText: string; showStuck: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <span className="flex h-3 w-5 items-center bg-panel"><span className="h-1 w-full bg-panel-line" /></span>なし
      <span className="ml-3">少</span>
      <span className="flex">
        {HEAT_COLORS.map((c) => <span key={c} className="h-3 w-5" style={{ background: c }} />)}
      </span>
      {maxText}
      {showStuck && (
        <span className="ml-3 flex items-center gap-1.5">
          <span className="flex size-4 items-center justify-center rounded-full" style={{ background: HEAT_COLORS[3] }}>
            <span className="size-2.5 rounded-full border border-panel-line bg-agv-body" />
          </span>
          次のポイントに着いていないAGV（停止した時間）
        </span>
      )}
    </div>
  );
}

/** 値の大きい場所の表。1つもなければ何も出さない */
export function RankingTable({ title, places }: { title: string; places: HeatPlace[] }) {
  if (places.length === 0) return null;
  return (
    <table className="w-full max-w-sm text-sm">
      <caption className="pb-1 text-left font-medium">{title}</caption>
      <tbody>
        {places.map((p) => (
          <tr key={p.key} className="border-t border-slate-200">
            <td className="py-1.5">{p.name}</td>
            <td className="py-1.5 text-right tabular-nums">{p.valueText}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
