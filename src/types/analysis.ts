import type { PointId } from "./map";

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
  /** 直近に着いたポイント */
  fromPointId: PointId;
  activity: Activity;
  loaded: boolean;
}

/** 隣のポイントへの移動1回分 */
export interface Pass {
  agvId: string;
  from: PointId;
  to: PointId;
  arriveSec: number;
  /** 走行 + 渋滞の合計。旋回は含まない */
  travelSec: number;
  congestedSec: number;
  loaded: boolean;
}

/** 次のポイントに着かないまま残った渋滞。どの通路へ進むはずだったかはログからわからない */
export interface StuckStop {
  agvId: string;
  pointId: PointId;
  congestedSec: number;
}

/** 装置の知らせで完了を確かめた受け渡し1回分。kindはAGVから見た向き */
export interface Transfer {
  agvId: string;
  pointId: PointId;
  kind: "pickup" | "dropoff";
  startSec: number;
  endSec: number;
}

export interface Timeline {
  endSec: number;
  segments: AgvSegment[];
  passes: Pass[];
  stuckStops: StuckStop[];
  transfers: Transfer[];
  warnings: string[];
}

export interface EdgeStat {
  key: string;
  a: PointId;
  b: PointId;
  passCount: number;
  congestedSec: number;
  delaySec: number;
}

/** ポイントに止まったままのAGVの渋滞 */
export interface PointStat {
  pointId: PointId;
  congestedSec: number;
  agvIds: string[];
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
  pointId: PointId;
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
  from: PointId;
  to: PointId;
  pickedUpSec: number;
  droppedOffSec: number;
}

export interface Analysis {
  endSec: number;
  edges: EdgeStat[];
  points: PointStat[];
  agvs: AgvStat[];
  equipments: EquipmentStat[];
  transports: Transport[];
  openRequests: number;
  warnings: string[];
}
