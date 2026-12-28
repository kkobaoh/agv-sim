import type { MapInfo } from "../types/map";
import type { SimulationConfig, SimulationProgress } from "../types/simulation";

export interface SimulatorApi {
  start(config: SimulationConfig): Promise<{ runId: string }>;
  cancel(runId: string): Promise<void>;
  getConfig(runId: string): Promise<SimulationConfig>;
  getMap(runId: string): Promise<MapInfo>;
  getProgress(runId: string): Promise<SimulationProgress>;
  /** .log ファイルの中身。実行中は、現時点までのログを返す */
  getLogFile(runId: string): Promise<string>;
}
