import { ErrorMessage } from "../../components/ErrorMessage";
import { Layout } from "../../components/Layout";
import { useResultFile } from "../../hooks/useResultFile";
import { useRunData } from "../../hooks/useSimulationAnalysis";
import { getRunId } from "../../lib/urls";
import { downloadResultFile } from "../../resultFile/downloadResultFile";
import { ResultFileButtons } from "./ResultFileButtons";
import { RunResult } from "./RunResult";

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
        onDownload={data && (() => downloadResultFile(data))}
        onOpen={file.open}
      />
      {file.error && <ErrorMessage message={file.error} />}
      {fetchError && <ErrorMessage message={fetchError} />}
      {!data && !runId && <p>「結果ファイルを開く」から、ダウンロードした結果ファイルを選んでください。</p>}
      {!data && runId && !fetchError && <p>読み込んでいます…</p>}
      {data && <RunResult data={data} source={file.opened ? "ファイルから表示" : null} />}
    </Layout>
  );
}
