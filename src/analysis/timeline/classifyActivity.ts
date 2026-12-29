import type { Activity } from "../../types/timeline";
import type { AgvStatus } from "../../types/log";
import type { PointId } from "../../types/map";

/** 行動を決めるのに必要な、AGVの状態 */
export interface AgvSituation {
  status: AgvStatus;
  goalPointId: PointId | null;
  currentPointId: PointId;
  loaded: boolean;
}

/** AGVの状態と目的地から、何をしている時間かを決める */
export function classifyActivity(s: AgvSituation): Activity {
  switch (s.status) {
    case "charging":
    case "transferring":
      return s.status;
    case "moving":
      return s.loaded ? "loadedRun" : "emptyRun";
    case "stopped":
      if (s.goalPointId === null) return "idle";
      // 目的地に着いて止まっているのは、装置の受け渡し許可を待っているため
      return s.goalPointId === s.currentPointId ? "waitingPermit" : "congested";
  }
}
