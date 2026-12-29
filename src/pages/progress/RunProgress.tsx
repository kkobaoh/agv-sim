import { AgvActivityChart } from "../../components/AgvActivityChart";
import { KpiRow } from "../../components/KpiRow";
import { Panel } from "../../components/Panel";
import { useAnalysis } from "../../hooks/useRunData";
import type { RunData } from "../../hooks/watchRun";
import { formatSec } from "../../lib/format";

/** 進み具合の棒と、ここまでの成績 */
export function RunProgress({ data, onCancel }: { data: RunData; onCancel: () => void }) {
  const analysis = useAnalysis(data);
  const { elapsedSec, durationSec } = data.progress;
  return (
    <>
      <Panel title={`${Math.floor((elapsedSec / durationSec) * 100)}%`}>
        <progress
          className="h-3 w-full appearance-none overflow-hidden rounded-full bg-slate-200 [&::-moz-progress-bar]:bg-blue-700 [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-blue-700"
          aria-label="進捗率" value={elapsedSec} max={durationSec}
        />
        <div className="mt-2 flex items-center justify-between text-sm text-slate-600">
          <span>{formatSec(elapsedSec)} / {formatSec(durationSec)}</span>
          <button type="button" onClick={onCancel} className="rounded border border-red-700 px-4 py-2 text-red-700">
            中止して結果を見る
          </button>
        </div>
      </Panel>
      <KpiRow summary={analysis.summary} />
      <Panel title="AGV別の時間の内訳"><AgvActivityChart agvs={analysis.agvs} /></Panel>
    </>
  );
}
