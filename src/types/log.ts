import type { PointId } from "./map";

/** .log から読んだ内容。.log の1行が entries の1件になる */
export interface SimulationLogs {
  /** 時刻の順。kind で種類を見分ける */
  entries: LogEntry[];
  /** ここまでの時刻のログが入っている */
  endSec: number;
  /** ログを読むときに見つけた問題 */
  warnings: string[];
}

export type LogEntry = AgvLog | EquipmentLog;

/** AGVが出すログ */
export type AgvLog = MoveLog | RotateLog | GoalLog | StatusLog;

/** 隣のポイントへの移動が終わった。開始時の位置も、時刻0で入れる */
export interface MoveLog {
  kind: "move";
  timeSec: number;
  agvId: string;
  /** 着いたポイント */
  pointId: PointId;
}

/** その場での回転が終わった */
export interface RotateLog {
  kind: "rotate";
  timeSec: number;
  agvId: string;
}

/** 目的地が変わった */
export interface GoalLog {
  kind: "goal";
  timeSec: number;
  agvId: string;
  /** null = 目的地なし */
  goalPointId: PointId | null;
}

export const AGV_STATUSES = ["moving", "stopped", "charging", "transferring"] as const;
export type AgvStatus = (typeof AGV_STATUSES)[number];

/** AGVの状態が変わった */
export interface StatusLog {
  kind: "status";
  timeSec: number;
  agvId: string;
  status: AgvStatus;
}

/** 装置から見た向きで書く */
export const EQUIPMENT_EVENT_TYPES = [
  "receiveReady", // 次のワークを投入できるようになった
  "unloadReady", // 加工が終わり、ワークを取り出せるようになった
  "workReceived", // AGVからワークを受け取った
  "workHandedOver", // AGVへワークを渡した
] as const;
export type EquipmentEventType = (typeof EQUIPMENT_EVENT_TYPES)[number];

/** 装置から知らせが出た */
export interface EquipmentLog {
  kind: "equipment";
  timeSec: number;
  /** 装置のID。どのロードポートのことかは、知らせの向きで決まる（findLoadPort） */
  equipmentId: string;
  type: EquipmentEventType;
}
