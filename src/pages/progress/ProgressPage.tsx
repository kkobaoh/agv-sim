import { useEffect, useState } from "react";
import { simulatorApi } from "../../api";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Layout } from "../../components/Layout";
import { useRunData } from "../../hooks/useRunData";
import { getRunId, resultUrl } from "../../lib/urls";
import { RunProgress } from "./RunProgress";

/** 進捗画面。終わったら結果画面へ移る */
export function ProgressPage() {
  const runId = getRunId();
  const { data, error } = useRunData(runId);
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
      {data && <RunProgress data={data} onCancel={cancel} />}
    </Layout>
  );
}
