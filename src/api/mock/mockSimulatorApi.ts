import type { SimulationLogs } from "../../types/log";
import type { SimulationConfig } from "../../types/simulation";
import type { SimulatorApi } from "../simulatorApi";
import { createMockMap } from "./mockMap";
import { simulate } from "./simulate";

/** どの設定でも、実時間20秒でシミュレーションが終わったことにする */
const PLAYBACK_MS = 20_000;

interface StoredRun {
  config: SimulationConfig;
  startedAt: number;
  cancelledAt: number | null;
}

// ページを移動するとメモリは消えるため、sessionStorageに残す
const storageKey = (runId: string) => `agv-sim-run:${runId}`;
const save = (runId: string, run: StoredRun) => sessionStorage.setItem(storageKey(runId), JSON.stringify(run));

function load(runId: string): StoredRun {
  const json = sessionStorage.getItem(storageKey(runId));
  if (!json) throw new Error("この実行は見つかりません。もう一度シミュレーションを開始してください。");
  return JSON.parse(json) as StoredRun;
}

function elapsedOf(run: StoredRun): number {
  const ratio = Math.min(1, ((run.cancelledAt ?? Date.now()) - run.startedAt) / PLAYBACK_MS);
  return Math.floor(ratio * run.config.durationMin * 60);
}

const cache = new Map<string, SimulationLogs>();

export const mockSimulatorApi: SimulatorApi = {
  async start(config) {
    const runId = `run-${Date.now()}`;
    save(runId, { config, startedAt: Date.now(), cancelledAt: null });
    return { runId };
  },
  async cancel(runId) {
    const run = load(runId);
    if (run.cancelledAt === null) save(runId, { ...run, cancelledAt: Date.now() });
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
    const until = <T extends { timeSec: number }>(items: T[]) => items.filter((l) => l.timeSec <= endSec);
    return {
      endSec,
      goals: until(all.goals),
      arrivals: until(all.arrivals),
      rotations: until(all.rotations),
      statuses: until(all.statuses),
      equipmentEvents: until(all.equipmentEvents),
    };
  },
};
