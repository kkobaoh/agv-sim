import type { PointId } from "./map";
import type { Activity } from "./timeline";

export interface EdgeStat {
  key: string;
  pointA: PointId;
  pointB: PointId;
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
  /** ロードポートのあるポイント。ロードポートの数だけある */
  pointIds: PointId[];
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

/** 全体の成績 */
export interface Summary {
  transportCount: number;
  /** まだAGVが来ていない、ロードポートの知らせの数 */
  openRequestCount: number;
  /** 完了した搬送がなければnull */
  avgTransportSec: number | null;
  maxTransportSec: number | null;
  /** 走った距離のうち、ワークなしの割合。走っていなければnull */
  emptyRunRatio: number | null;
  /** 全AGVの渋滞時間の合計 */
  congestedSec: number;
  /** 全AGVの時間のうち、渋滞の割合 */
  congestedRatio: number | null;
}

export interface Analysis {
  endSec: number;
  summary: Summary;
  edges: EdgeStat[];
  points: PointStat[];
  agvs: AgvStat[];
  equipments: EquipmentStat[];
  transports: Transport[];
  warnings: string[];
}
