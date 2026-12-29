import type { PointId } from "./map";

/** AGVの行動。画面には、この順で並べる */
export const ACTIVITIES = [
  "loadedRun", "emptyRun", "turning", "transferring", "waitingPermit", "charging", "congested", "idle",
] as const;
export type Activity = (typeof ACTIVITIES)[number];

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

/** 受け渡し1回分。AGVが受け渡し中の状態だった間 */
export interface Transfer {
  agvId: string;
  pointId: PointId;
  startSec: number;
  endSec: number;
  /**
   * pickup = AGVが受け取った、dropoff = AGVが渡した（どちらも装置の知らせで確かめたもの）。
   * failed = 装置の知らせがないまま終わった。ongoing = ログの終わりで、まだ途中
   */
  result: "pickup" | "dropoff" | "failed" | "ongoing";
  /** 始まる前に、AGVがワークを持っていたか */
  loadedBefore: boolean;
}

/** 目的地に着く前に、別の目的地へ変わった */
export interface GoalChange {
  agvId: string;
  timeSec: number;
}

/** 装置がAGVを呼んだ知らせ */
export interface TransferRequest {
  equipmentId: string;
  /** 知らせの向きから決めた、受け渡しに使うロードポート */
  loadPortId: string;
  type: "receiveReady" | "unloadReady";
  timeSec: number;
  /** 知らせのあと、そのロードポートで最初に始まった受け渡し。まだなければnull */
  answeredBy: Transfer | null;
}

/** ログから読み取った「起きたこと」。集計はすべて、これとマップから求める */
export interface Timeline {
  endSec: number;
  segments: AgvSegment[];
  passes: Pass[];
  stuckStops: StuckStop[];
  transfers: Transfer[];
  goalChanges: GoalChange[];
  requests: TransferRequest[];
}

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
