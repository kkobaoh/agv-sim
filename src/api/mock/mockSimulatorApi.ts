import type { SimulationLogs } from "../../types/log";
import type { SimulationConfig, SimulationProgress } from "../../types/simulation";
import { formatSimulatorLog } from "../../log/readers/simulatorReader";
import type { SimulatorApi } from "../simulatorApi";
import { createMockMap } from "./mockMap";
import { simulate } from "./simulate";

/** どの設定でも、実時間20秒でシミュレーションが終わったことにする */
const PLAYBACK_MS = 20_000;

export interface StoredRun {
  config: SimulationConfig;
  startedAt: number;
  cancelledAt: number | null;
}

/** 実行の保存先。画面ではsessionStorage、仮サーバー（dev/stubApi.ts）ではメモリ */
export interface RunStore {
  get(runId: string): StoredRun | undefined;
  set(runId: string, run: StoredRun): void;
}

// ページを移動するとメモリは消えるため、sessionStorageに残す
const storageKey = (runId: string) => `agv-sim-run:${runId}`;
const sessionStore: RunStore = {
  get(runId) {
    const json = sessionStorage.getItem(storageKey(runId));
    return json ? (JSON.parse(json) as StoredRun) : undefined;
  },
  set: (runId, run) => sessionStorage.setItem(storageKey(runId), JSON.stringify(run)),
};

/** シミュレーションの中で、ここまでに進んだ秒数 */
function elapsedOf(run: StoredRun): number {
  const ratio = Math.min(1, ((run.cancelledAt ?? Date.now()) - run.startedAt) / PLAYBACK_MS);
  return Math.floor(ratio * run.config.durationMin * 60);
}

/** 今の進捗。時間いっぱいまで進んだら完了、その前に中止されていたら中止 */
function progressOf(run: StoredRun): SimulationProgress {
  const elapsedSec = elapsedOf(run);
  const durationSec = run.config.durationMin * 60;
  const state = elapsedSec >= durationSec ? "completed" : run.cancelledAt !== null ? "cancelled" : "running";
  return { state, elapsedSec, durationSec };
}

/** 保存した実行がないときの知らせ */
export const RUN_NOT_FOUND = "この実行は見つかりません。もう一度シミュレーションを開始してください。";

/** サーバーの代わりに、ログをその場で作って返す */
export function createMockSimulatorApi(store: RunStore): SimulatorApi {
  const cache = new Map<string, SimulationLogs>();
  /** 保存した実行を読む。なければ例外にする */
  const load = (runId: string): StoredRun => {
    const run = store.get(runId);
    if (!run) throw new Error(RUN_NOT_FOUND);
    return run;
  };
  return {
    async start(config) {
      const runId = `run-${Date.now()}`;
      store.set(runId, { config, startedAt: Date.now(), cancelledAt: null });
      return { runId };
    },
    async cancel(runId) {
      const run = load(runId);
      if (run.cancelledAt === null) store.set(runId, { ...run, cancelledAt: Date.now() });
    },
    async getConfig(runId) {
      return load(runId).config;
    },
    async getMap(runId) {
      return createMockMap(load(runId).config.equipmentCount);
    },
    async getProgress(runId) {
      return progressOf(load(runId));
    },
    async getLogFile(runId) {
      const run = load(runId);
      const logs = cache.get(runId) ?? simulate(run.config);
      cache.set(runId, logs);
      const { state, elapsedSec } = progressOf(run);
      return formatSimulatorLog({ ...logs, endSec: elapsedSec }, run.startedAt, state !== "running");
    },
  };
}

export const mockSimulatorApi = createMockSimulatorApi(sessionStore);
