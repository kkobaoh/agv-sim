import type { SimulationLogs } from "../../types/log";
import type { SimulationConfig } from "../../types/simulation";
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

/** サーバーの代わりに、ログをその場で作って返す */
export function createMockSimulatorApi(store: RunStore): SimulatorApi {
  const cache = new Map<string, SimulationLogs>();
  /** 保存した実行を読む。なければ例外にする */
  const load = (runId: string): StoredRun => {
    const run = store.get(runId);
    if (!run) throw new Error("この実行は見つかりません。もう一度シミュレーションを開始してください。");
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
      const run = load(runId);
      const elapsedSec = elapsedOf(run);
      const durationSec = run.config.durationMin * 60;
      const state = elapsedSec >= durationSec ? "completed" : run.cancelledAt !== null ? "cancelled" : "running";
      return { state, elapsedSec, durationSec };
    },
    async getLogs(runId) {
      const run = load(runId);
      const all = cache.get(runId) ?? simulate(run.config);
      cache.set(runId, all);
      const endSec = elapsedOf(run);
      /** ここまでに出たログだけにする */
      const until = <T extends { timeSec: number }>(items: T[]) => items.filter((l) => l.timeSec <= endSec);
      return {
        endSec,
        goals: until(all.goals),
        moves: until(all.moves),
        rotations: until(all.rotations),
        statuses: until(all.statuses),
        equipmentEvents: until(all.equipmentEvents),
      };
    },
  };
}

export const mockSimulatorApi = createMockSimulatorApi(sessionStore);
