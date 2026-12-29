import type { RunData } from "../hooks/watchRun";
import { toAgvSpec } from "../types/simulation";
import { formatSimulatorLog } from "../log/readers/simulatorReader";
import { analyzeLogs } from "../analysis/analyzeLogs";
import { createMockMap } from "../api/mock/mockMap";
import { simulate } from "../api/mock/simulate";
import { DEFAULT_CONFIG } from "../pages/setup/validateConfig";

/** Storybookと画面のテストで共用する、毎回同じ内容のサンプル */
export const sampleMap = createMockMap(DEFAULT_CONFIG.equipmentCount);

export function sampleAnalysis(agvCount = DEFAULT_CONFIG.agvCount) {
  const config = { ...DEFAULT_CONFIG, agvCount };
  return analyzeLogs(simulate(config), sampleMap, config);
}

/** 最後まで実行したときの、実行の情報すべて */
export function sampleRunData(): RunData {
  const logs = simulate(DEFAULT_CONFIG);
  return {
    spec: toAgvSpec(DEFAULT_CONFIG),
    map: sampleMap,
    progress: { state: "completed", elapsedSec: logs.endSec, durationSec: logs.endSec },
    logText: formatSimulatorLog(logs, 0, true),
  };
}
