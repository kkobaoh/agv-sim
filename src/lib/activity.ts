import { ACTIVITIES, type Activity } from "../types/analysis";

/** 行動ごとの呼び名と色。隣り合う色は色覚多様性でも見分けられる並びなので、行動の順番（ACTIVITIES）を変えない */
const STYLES: Record<Activity, { label: string; color: string }> = {
  loadedRun: { label: "運搬走行", color: "#257de0" },
  emptyRun: { label: "空走行", color: "#f47230" },
  turning: { label: "旋回", color: "#00b894" },
  transferring: { label: "受け渡し", color: "#f2a600" },
  waitingPermit: { label: "許可待ち", color: "#ee7fac" },
  charging: { label: "充電", color: "#008a17" },
  congested: { label: "渋滞", color: "#6a4ce2" },
  idle: { label: "待機", color: "#cbd5e1" },
};

/** 表示順に並べた、行動の呼び名と色 */
export const ACTIVITY_STYLES = ACTIVITIES.map((id) => ({ id, ...STYLES[id] }));
