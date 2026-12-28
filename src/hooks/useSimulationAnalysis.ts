import { useEffect, useMemo, useState } from "react";
import { analyzeLogs } from "../analysis/analyzeLogs";
import { simulatorApi } from "../api";
import type { SimulationLogs } from "../types/log";
import type { LayoutFile, MapInfo } from "../types/map";
import type { SimulationConfig, SimulationProgress } from "../types/simulation";

const POLL_MS = 1000;

interface Loaded {
  config: SimulationConfig;
  map: MapInfo;
  layout: LayoutFile;
  progress: SimulationProgress;
  logs: SimulationLogs;
}

/** 地図の配置（layout.json）を読む */
async function fetchLayout(): Promise<LayoutFile> {
  const res = await fetch("./layout.json");
  if (!res.ok) throw new Error("配置ファイル（layout.json）を読み込めません。");
  return (await res.json()) as LayoutFile;
}

/** 実行データの取得と解析。実行中は1秒ごとに取り直す */
export function useSimulationAnalysis(runId: string | null) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!runId) {
      setError("実行IDが指定されていません。");
      return;
    }
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const run = async () => {
      try {
        const [config, map, layout] = await Promise.all([
          simulatorApi.getConfig(runId), simulatorApi.getMap(runId), fetchLayout(),
        ]);
        const poll = async () => {
          try {
            // 進捗を先に取る。完了と分かった後のログは、必ず最後まで揃っている
            const progress = await simulatorApi.getProgress(runId);
            const logs = await simulatorApi.getLogs(runId);
            if (!active) return;
            setData({ config, map, layout, progress, logs });
            setError(null);
            if (progress.state === "running") timer = setTimeout(poll, POLL_MS);
          } catch (e) {
            if (!active) return;
            setError(messageOf(e));
            timer = setTimeout(poll, POLL_MS); // 一時的な通信エラーなら次で回復する
          }
        };
        await poll();
      } catch (e) {
        if (active) setError(messageOf(e));
      }
    };
    void run();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [runId]);

  const analysis = useMemo(() => data && analyzeLogs(data.logs, data.map, data.config), [data]);
  return { data, analysis, error };
}

/** 例外から、画面に出す文を取り出す */
const messageOf = (e: unknown) => (e instanceof Error ? e.message : "データを取得できませんでした。");
