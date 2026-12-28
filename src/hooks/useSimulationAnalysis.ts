import { useEffect, useMemo, useState } from "react";
import { analyzeRun } from "../analysis/analyzeRun";
import { watchRun, type RunData } from "./watchRun";

/** 実行データをAPIから取る。実行中は1秒ごとに取り直す。実行IDがなければ何もしない */
export function useRunData(runId: string | null) {
  const [data, setData] = useState<RunData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!runId) return;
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

  return { data, error };
}

/** 実行データを解析する。データが変わったときだけ計算し直す */
export function useAnalysis(data: RunData) {
  return useMemo(() => analyzeRun(data), [data]);
}

/** 実行データの取得と解析。実行IDがなければエラーにする */
export function useSimulationAnalysis(runId: string | null) {
  const { data, error } = useRunData(runId);
  const analysis = useMemo(() => data && analyzeRun(data), [data]);
  return { data, analysis, error: runId ? error : "実行IDが指定されていません。" };
}
