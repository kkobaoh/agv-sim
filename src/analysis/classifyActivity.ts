import type { Activity } from "../types/analysis";
import type { AgvStatus } from "../types/log";

interface AgvSituation {
  status: AgvStatus;
  goalPointId: string | null;
  currentPointId: string;
  loaded: boolean;
}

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
