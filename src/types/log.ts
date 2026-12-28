export type AgvStatus = "moving" | "stopped" | "charging" | "transferring";

export interface GoalLog {
  timeSec: number;
  agvId: string;
  /** null = 目的地なし */
  goalPointId: string | null;
}

/** 隣のポイントへの移動が終わった。開始時の位置も、時刻0で入れる */
export interface MoveLog {
  timeSec: number;
  agvId: string;
  /** 着いたポイント */
  pointId: string;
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

export type EquipmentEventType =
  | "receiveReady" // ワークの受け取りが可能になった
  | "unloadReady" // 処理が完了し、払い出しが可能になった
  | "transferPermitted"; // AGV到着後に装置が出す受け渡し許可

export interface EquipmentEvent {
  timeSec: number;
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
}
