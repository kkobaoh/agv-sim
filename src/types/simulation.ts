export interface SimulationConfig {
  agvCount: number;
  equipmentCount: number;
  durationMin: number;
  /** 以下は標準時間の計算にも使う */
  agvSpeedMmPerSec: number;
  hoistSpeedMmPerSec: number;
  transferFixedSec: number;
}

export type RunState = "running" | "completed" | "cancelled";

export interface SimulationProgress {
  state: RunState;
  elapsedSec: number;
  durationSec: number;
}
