import { simulatorApi } from "../api";
import { parseLogFile } from "../log/parseLogFile";
import type { SimulationLogs } from "../types/log";
import type { LayoutFile, MapInfo } from "../types/map";
import type { SimulationConfig, SimulationProgress } from "../types/simulation";

const POLL_MS = 1000;

/** 実行中に変わらない情報 */
interface RunSetup {
  config: SimulationConfig;
  map: MapInfo;
  layout: LayoutFile;
}

/** 画面に出すのに必要な、実行の情報すべて */
export interface RunData extends RunSetup {
  progress: SimulationProgress;
  logs: SimulationLogs;
}

interface Listener {
  onData: (data: RunData) => void;
  onError: (message: string) => void;
}

/** 実行の情報を取り、終わるまで1秒ごとに取り直して知らせる。signal で止める */
export async function watchRun(runId: string, signal: AbortSignal, listener: Listener): Promise<void> {
  try {
    const setup = await fetchSetup(runId);
    await pollUntilFinished(runId, setup, signal, listener);
  } catch (e) {
    if (!signal.aborted) listener.onError(messageOf(e));
  }
}

/** 終わるまで繰り返し取る。一時的な通信エラーなら次で回復するので、知らせるだけで続ける */
async function pollUntilFinished(runId: string, setup: RunSetup, signal: AbortSignal, listener: Listener): Promise<void> {
  while (!signal.aborted) {
    try {
      const data = { ...setup, ...(await fetchCurrent(runId)) };
      if (signal.aborted) return;
      listener.onData(data);
      if (data.progress.state !== "running") return;
    } catch (e) {
      if (!signal.aborted) listener.onError(messageOf(e));
    }
    await sleep(POLL_MS);
  }
}

/** 最初に1回だけ取る情報 */
async function fetchSetup(runId: string): Promise<RunSetup> {
  const [config, map, layout] = await Promise.all([
    simulatorApi.getConfig(runId),
    simulatorApi.getMap(runId),
    fetchLayout(),
  ]);
  return { config, map, layout };
}

/** 今の進捗とログ。進捗を先に取るので、完了と分かった後のログは必ず最後まで揃っている */
async function fetchCurrent(runId: string): Promise<{ progress: SimulationProgress; logs: SimulationLogs }> {
  const progress = await simulatorApi.getProgress(runId);
  const text = await simulatorApi.getLogFile(runId);
  return { progress, logs: parseLogFile(text, progress.elapsedSec) };
}

/** 地図の配置（layout.json）を読む */
async function fetchLayout(): Promise<LayoutFile> {
  const res = await fetch("./layout.json");
  if (!res.ok) throw new Error("配置ファイル（layout.json）を読み込めません。");
  return (await res.json()) as LayoutFile;
}

/** 指定した時間だけ待つ */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 例外から、画面に出す文を取り出す */
const messageOf = (e: unknown) => (e instanceof Error ? e.message : "データを取得できませんでした。");
