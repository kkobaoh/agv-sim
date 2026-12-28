import { ErrorMessage } from "../../components/ErrorMessage";
import { Layout } from "../../components/Layout";
import { ResultDashboard } from "../../components/ResultDashboard";
import { useSimulationAnalysis } from "../../hooks/useSimulationAnalysis";
import { formatSec } from "../../lib/format";
import { getRunId } from "../../lib/urls";

const STATE_LABEL = { completed: "完了", cancelled: "途中で中止", running: "実行中（途中経過）" };

/** 結果画面 */
export function ResultPage() {
  const { data, analysis, error } = useSimulationAnalysis(getRunId());
  return (
    <Layout title="シミュレーション結果">
      {error && <ErrorMessage message={error} />}
      {!data && !error && <p>読み込んでいます…</p>}
      {data && analysis && (
        <>
          <p className="text-sm text-slate-600">
            {STATE_LABEL[data.progress.state]}・{formatSec(data.progress.elapsedSec)}・AGV {data.config.agvCount}台・装置 {data.config.equipmentCount}台
          </p>
          <ResultDashboard analysis={analysis} map={data.map} layout={data.layout} />
        </>
      )}
    </Layout>
  );
}
