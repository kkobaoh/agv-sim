import { useEffect, useMemo, useState } from "react";
import { analyzeRun } from "../analysis/analyzeLogs";
import type { Analysis } from "../types/analysis";
import { watchRun, type RunData } from "./watchRun";

/** 実行の情報をAPIから取る。実行中は1秒ごとに取り直す。実行IDがなければエラーにする */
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

  return { data, error: runId ? error : "実行IDが指定されていません。" };
}

/** 実行の情報を解析する。情報が変わったときだけ計算し直す */
export function useAnalysis(data: RunData): Analysis {
  return useMemo(() => analyzeRun(data), [data]);
}
