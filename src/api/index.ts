import { mockSimulatorApi } from "./mock/mockSimulatorApi";
import type { SimulatorApi } from "./simulatorApi";

/** 本物のAPIができたら、HTTP版の実装を作ってここだけ差し替える */
export const simulatorApi: SimulatorApi = mockSimulatorApi;
