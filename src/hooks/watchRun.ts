import { simulatorApi } from "../api";
import type { MapInfo } from "../types/map";
import { toAgvSpec, type AgvSpec, type SimulationProgress } from "../types/simulation";

const POLL_MS = 1000;

/** 実行中に変わらない情報 */
interface RunSetup {
  spec: AgvSpec;
  map: MapInfo;
}

/** 画面に出すのに必要な、実行の情報すべて。結果ファイルにも、これをそのまま入れる */
export interface RunData extends RunSetup {
  progress: SimulationProgress;
  /** .log の中身 */
  logText: string;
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
  const [config, map] = await Promise.all([simulatorApi.getConfig(runId), simulatorApi.getMap(runId)]);
  return { spec: toAgvSpec(config), map };
}

/** 今の進捗とログ。進捗を先に取るので、完了と分かった後のログは必ず最後まで揃っている */
async function fetchCurrent(runId: string): Promise<{ progress: SimulationProgress; logText: string }> {
  const progress = await simulatorApi.getProgress(runId);
  const logText = await simulatorApi.getLogFile(runId);
  return { progress, logText };
}

/** 指定した時間だけ待つ */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 例外から、画面に出す文を取り出す */
const messageOf = (e: unknown) => (e instanceof Error ? e.message : "データを取得できませんでした。");
