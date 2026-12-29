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
