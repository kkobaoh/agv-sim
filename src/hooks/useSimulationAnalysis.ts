import { useEffect, useMemo, useState } from "react";
import { analyzeLogs } from "../analysis/analyzeLogs";
import { watchRun, type RunData } from "./watchRun";

/** 実行データの取得と解析。実行中は1秒ごとに取り直す */
export function useSimulationAnalysis(runId: string | null) {
  const [data, setData] = useState<RunData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!runId) {
      setError("実行IDが指定されていません。");
      return;
    }
    const controller = new AbortController();
    void watchRun(runId, controller.signal, {
      onData: (latest) => {
        setData(latest);
        setError(null);
      },
      onError: setError,
    });
    return () => controller.abort();
  }, [runId]);

  const analysis = useMemo(() => data && analyzeLogs(data.logs, data.map, data.config), [data]);
  return { data, analysis, error };
}
