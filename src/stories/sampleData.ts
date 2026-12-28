import layoutJson from "../../public/layout.json";
import { analyzeLogs } from "../analysis/analyzeLogs";
import { createMockMap } from "../api/mock/mockMap";
import { simulate } from "../api/mock/simulate";
import { DEFAULT_CONFIG } from "../pages/setup/validateConfig";
import type { LayoutFile } from "../types/map";

/** Storybookと画面のテストで共用する、毎回同じ内容のサンプル */
export const sampleLayout: LayoutFile = layoutJson as LayoutFile;
export const sampleMap = createMockMap(DEFAULT_CONFIG.equipmentCount);

export function sampleAnalysis(agvCount = DEFAULT_CONFIG.agvCount) {
  const config = { ...DEFAULT_CONFIG, agvCount };
  return analyzeLogs(simulate(config), sampleMap, config);
}
