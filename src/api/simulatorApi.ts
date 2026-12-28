import type { SimulationLogs } from "../types/log";
import type { MapInfo } from "../types/map";
import type { SimulationConfig, SimulationProgress } from "../types/simulation";

export interface SimulatorApi {
  start(config: SimulationConfig): Promise<{ runId: string }>;
  cancel(runId: string): Promise<void>;
  getConfig(runId: string): Promise<SimulationConfig>;
  getMap(runId: string): Promise<MapInfo>;
  getProgress(runId: string): Promise<SimulationProgress>;
  /** 実行中は、現時点までのログを返す */
  getLogs(runId: string): Promise<SimulationLogs>;
}
