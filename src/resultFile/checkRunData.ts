import type { RunData } from "../hooks/watchRun";
import type { MapInfo } from "../types/map";

/** 値が期待した形かを確かめる関数 */
type Check = (value: unknown) => boolean;

const isString: Check = (value) => typeof value === "string";
const isNumber: Check = (value) => typeof value === "number" && Number.isFinite(value);
const isInteger: Check = (value) => Number.isInteger(value);

/** 決まった文字のどれか */
const oneOf = (...choices: string[]): Check => (value) => choices.includes(value as string);

/** すべての要素が item に合う配列 */
const listOf = (item: Check): Check => (value) => Array.isArray(value) && value.every(item);

/** 項目ごとの確かめに、すべて合うオブジェクト。余分な項目は気にしない */
const shapeOf = (checks: Record<string, Check>): Check => (value) => {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return Object.entries(checks).every(([key, check]) => check(record[key]));
};

const isConfig = shapeOf({
  agvCount: isInteger, equipmentCount: isInteger, durationMin: isNumber,
  agvSpeedMmPerSec: isNumber, hoistSpeedMmPerSec: isNumber, transferFixedSec: isNumber,
});

const isPoint = shapeOf({ id: isInteger, panelType: oneOf("normal", "transfer", "standby", "specialTransfer") });
const isEdge = shapeOf({
  pointA: isInteger, pointB: isInteger, angleDeg: isNumber, distanceMm: isNumber,
  direction: oneOf("aToB", "bToA", "both"),
});
const isLoadPort = shapeOf({
  id: isString, equipmentId: isString, type: oneOf("load", "unload", "both"),
  pointId: isInteger, transferHeightMm: isNumber,
});
const isMapShape = shapeOf({ points: listOf(isPoint), edges: listOf(isEdge), loadPorts: listOf(isLoadPort) });

/** 外から来た値が、マップの形をしているか */
export const isMap = (value: unknown): value is MapInfo => isMapShape(value);


const isProgress = shapeOf({
  state: oneOf("running", "completed", "cancelled"), elapsedSec: isNumber, durationSec: isNumber,
});

const isRunDataShape = shapeOf({ config: isConfig, map: isMapShape, progress: isProgress, logText: isString });

/** 外から来た値が、結果画面を出すのに必要な情報の形をしているか */
export const isRunData = (value: unknown): value is RunData => isRunDataShape(value);
