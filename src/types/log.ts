import type { PointId } from "./map";

export type AgvStatus = "moving" | "stopped" | "charging" | "transferring";

export interface GoalLog {
  timeSec: number;
  agvId: string;
  /** null = 目的地なし */
  goalPointId: PointId | null;
}

/** 隣のポイントへの移動が終わった。開始時の位置も、時刻0で入れる */
export interface MoveLog {
  timeSec: number;
  agvId: string;
  /** 着いたポイント */
  pointId: PointId;
}

/** その場での回転が終わった */
export interface RotationLog {
  timeSec: number;
  agvId: string;
}

export interface StatusLog {
  timeSec: number;
  agvId: string;
  status: AgvStatus;
}

/** 装置から見た向きで書く */
export type EquipmentEventType =
  | "receiveReady" // 次のワークを投入できるようになった
  | "unloadReady" // 加工が終わり、ワークを取り出せるようになった
  | "workReceived" // AGVからワークを受け取った
  | "workHandedOver"; // AGVへワークを渡した

export interface EquipmentEvent {
  timeSec: number;
  /** ロードポートのID */
  equipmentId: string;
  type: EquipmentEventType;
}

export interface SimulationLogs {
  /** ここまでの時刻のログが入っている */
  endSec: number;
  goals: GoalLog[];
  moves: MoveLog[];
  rotations: RotationLog[];
  statuses: StatusLog[];
  equipmentEvents: EquipmentEvent[];
  /** ログを読むときに見つけた問題 */
  warnings: string[];
}
