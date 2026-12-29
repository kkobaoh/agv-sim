/** AGVの性能。標準の走行時間と、受け渡し時間の計算に使う */
export interface AgvSpec {
  agvSpeedMmPerSec: number;
  hoistSpeedMmPerSec: number;
  transferFixedSec: number;
}

/** シミュレータへの指示。台数と時間に、AGVの性能を合わせたもの */
export interface SimulationConfig extends AgvSpec {
  agvCount: number;
  equipmentCount: number;
  durationMin: number;
}

/** 設定から、AGVの性能だけを取り出す */
export function toAgvSpec({ agvSpeedMmPerSec, hoistSpeedMmPerSec, transferFixedSec }: AgvSpec): AgvSpec {
  return { agvSpeedMmPerSec, hoistSpeedMmPerSec, transferFixedSec };
}

export const RUN_STATES = ["running", "completed", "cancelled"] as const;
export type RunState = (typeof RUN_STATES)[number];

export interface SimulationProgress {
  state: RunState;
  elapsedSec: number;
  durationSec: number;
}
