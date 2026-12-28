import type { AgvStatus } from "./log";

export type Activity =
  | "loadedRun"
  | "emptyRun"
  | "turning"
  | "transferring"
  | "waitingPermit"
  | "charging"
  | "congested"
  | "idle";

/** AGVの状態が変わらない1区間 */
export interface AgvSegment {
  agvId: string;
  startSec: number;
  endSec: number;
  fromPointId: string;
  toPointId: string | null;
  goalPointId: string | null;
  status: AgvStatus;
  activity: Activity;
  loaded: boolean;
}

/** 隣のポイントへの移動1回分 */
export interface Pass {
  agvId: string;
  from: string;
  to: string;
  arriveSec: number;
  /** 走行 + 渋滞の合計。旋回は含まない */
  travelSec: number;
  congestedSec: number;
  loaded: boolean;
}

/** 完了した受け渡し1回分。kindはAGVから見た向き */
export interface Transfer {
  agvId: string;
  pointId: string;
  kind: "pickup" | "dropoff";
  startSec: number;
  endSec: number;
}

export interface Timeline {
  endSec: number;
  segments: AgvSegment[];
  passes: Pass[];
  transfers: Transfer[];
}

export interface EdgeStat {
  key: string;
  a: string;
  b: string;
  passCount: number;
  congestedSec: number;
  delaySec: number;
}

export interface AgvStat {
  agvId: string;
  secByActivity: Record<Activity, number>;
  loadedDistanceMm: number;
  emptyDistanceMm: number;
  goalChanges: number;
}

export interface EquipmentStat {
  equipmentId: string;
  pointId: string;
  /** 受け取り可能 → 受け渡し開始の待ち時間 */
  receiveWaitSec: number;
  /** 払い出し可能 → 受け渡し開始の待ち時間 */
  unloadWaitSec: number;
  transferCount: number;
  /** 受け渡し時間（実績 - 標準）の平均。実績がなければnull */
  avgTransferDelaySec: number | null;
}

export interface Transport {
  agvId: string;
  from: string;
  to: string;
  pickedUpSec: number;
  droppedOffSec: number;
}

export interface Analysis {
  endSec: number;
  edges: EdgeStat[];
  agvs: AgvStat[];
  equipments: EquipmentStat[];
  transports: Transport[];
  openRequests: number;
  warnings: string[];
}
