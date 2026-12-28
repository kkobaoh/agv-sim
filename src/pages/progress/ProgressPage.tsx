import { useEffect, useState } from "react";
import { simulatorApi } from "../../api";
import { AgvActivityChart } from "../../components/AgvActivityChart";
import { ErrorMessage } from "../../components/ErrorMessage";
import { KpiRow } from "../../components/KpiRow";
import { Layout } from "../../components/Layout";
import { Panel } from "../../components/Panel";
import { useSimulationAnalysis } from "../../hooks/useSimulationAnalysis";
import { formatSec } from "../../lib/format";
import { getRunId, resultUrl } from "../../lib/urls";

/** 進捗画面。終わったら結果画面へ移る */
export function ProgressPage() {
  const runId = getRunId();
  const { data, analysis, error } = useSimulationAnalysis(runId);
  const [cancelError, setCancelError] = useState(false);
  const state = data?.progress.state;

  useEffect(() => {
    // 戻るボタンで進捗画面に戻って再び飛ばされないよう、履歴を置き換える
    if (runId && state && state !== "running") location.replace(resultUrl(runId));
  }, [runId, state]);

  /** シミュレーションを中止し、そこまでの結果を開く */
  const cancel = async () => {
    if (!runId) return;
    try {
      await simulatorApi.cancel(runId);
      location.replace(resultUrl(runId));
    } catch {
      setCancelError(true);
    }
  };

  return (
    <Layout title="進捗">
      {error && <ErrorMessage message={error} />}
      {cancelError && <ErrorMessage message="中止できませんでした。もう一度お試しください。" />}
      {!data && !error && <p>読み込んでいます…</p>}
      {data && analysis && (
        <>
          <Panel title={`${Math.floor((data.progress.elapsedSec / data.progress.durationSec) * 100)}%`}>
            <progress
              className="h-3 w-full appearance-none overflow-hidden rounded-full bg-slate-200 [&::-moz-progress-bar]:bg-blue-700 [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-blue-700"
              aria-label="進捗率" value={data.progress.elapsedSec} max={data.progress.durationSec}
            />
            <div className="mt-2 flex items-center justify-between text-sm text-slate-600">
              <span>{formatSec(data.progress.elapsedSec)} / {formatSec(data.progress.durationSec)}</span>
              <button type="button" onClick={cancel} className="rounded border border-red-700 px-4 py-2 text-red-700">
                中止して結果を見る
              </button>
            </div>
          </Panel>
          <KpiRow summary={analysis.summary} />
          <Panel title="AGV別の時間の内訳"><AgvActivityChart agvs={analysis.agvs} /></Panel>
        </>
      )}
    </Layout>
  );
}
