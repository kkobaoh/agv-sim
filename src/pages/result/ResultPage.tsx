import { ErrorMessage } from "../../components/ErrorMessage";
import { Layout } from "../../components/Layout";
import { ResultDashboard } from "../../components/ResultDashboard";
import { useResultFile } from "../../hooks/useResultFile";
import { useAnalysis, useRunData } from "../../hooks/useSimulationAnalysis";
import type { RunData } from "../../hooks/watchRun";
import { downloadTextFile } from "../../lib/downloadTextFile";
import { formatSec } from "../../lib/format";
import { getRunId } from "../../lib/urls";
import { formatResultFile, resultFileName } from "../../resultFile/resultFile";
import { ResultFileButtons } from "./ResultFileButtons";

const STATE_LABEL = { completed: "完了", cancelled: "途中で中止", running: "実行中（途中経過）" };

/** 結果画面。実行IDがあればAPIから取り、結果ファイルを開いたら、そちらを出す */
export function ResultPage() {
  const runId = getRunId();
  const fetched = useRunData(runId);
  const file = useResultFile();
  const data = file.opened ?? fetched.data;
  const fetchError = file.opened ? null : fetched.error;
  return (
    <Layout title="シミュレーション結果">
      <ResultFileButtons
        onDownload={data && (() => downloadTextFile(resultFileName(data), formatResultFile(data)))}
        onOpen={file.open}
      />
      {file.error && <ErrorMessage message={file.error} />}
      {fetchError && <ErrorMessage message={fetchError} />}
      {!data && !runId && <p>「結果ファイルを開く」から、ダウンロードした結果ファイルを選んでください。</p>}
      {!data && runId && !fetchError && <p>読み込んでいます…</p>}
      {data && <Result data={data} isFile={file.opened !== null} />}
    </Layout>
  );
}

/** 実行の概要と、解析の結果 */
function Result({ data, isFile }: { data: RunData; isFile: boolean }) {
  const analysis = useAnalysis(data);
  const { progress, config } = data;
  return (
    <>
      <p className="text-sm text-slate-600">
        {isFile && "ファイルから表示・"}
        {STATE_LABEL[progress.state]}・{formatSec(progress.elapsedSec)}・AGV {config.agvCount}台・装置 {config.equipmentCount}台
      </p>
      <ResultDashboard analysis={analysis} map={data.map} />
    </>
  );
}
