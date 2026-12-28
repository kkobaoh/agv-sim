import type { Activity } from "../types/analysis";

/** 表示順と色。隣り合う色は色覚多様性でも見分けられる並びなので、順番を変えない */
export const ACTIVITIES: { id: Activity; label: string; color: string }[] = [
  { id: "loadedRun", label: "運搬走行", color: "#257de0" },
  { id: "emptyRun", label: "空走行", color: "#f47230" },
  { id: "turning", label: "旋回", color: "#00b894" },
  { id: "transferring", label: "受け渡し", color: "#f2a600" },
  { id: "waitingPermit", label: "許可待ち", color: "#ee7fac" },
  { id: "charging", label: "充電", color: "#008a17" },
  { id: "congested", label: "渋滞", color: "#6a4ce2" },
  { id: "idle", label: "待機", color: "#cbd5e1" },
];
