import { createHttpSimulatorApi } from "./httpSimulatorApi";
import { mockSimulatorApi } from "./mock/mockSimulatorApi";
import type { SimulatorApi } from "./simulatorApi";

const base = import.meta.env.VITE_API_BASE as string | undefined;

/** つなぎ先（.env.api）があればHTTP、なければブラウザの中のモックを使う */
export const simulatorApi: SimulatorApi = base ? createHttpSimulatorApi(base) : mockSimulatorApi;
