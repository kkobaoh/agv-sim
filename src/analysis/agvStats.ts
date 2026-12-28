import type { Activity, AgvStat, Timeline } from "../types/analysis";
import type { GoalLog } from "../types/log";
import type { PointDistance } from "../types/map";
import { edgeKey, toDistanceMap } from "./edgeStats";

/** すべて0秒の、行動ごとの時間 */
const emptyActivity = (): Record<Activity, number> => ({
  loadedRun: 0, emptyRun: 0, turning: 0, transferring: 0, waitingPermit: 0, charging: 0, congested: 0, idle: 0,
});

/** AGVごとに、行動別の時間、走った距離、目的地の変更回数を集計する */
export function agvStats(timeline: Timeline, goals: GoalLog[], distances: PointDistance[]): AgvStat[] {
  const distanceMap = toDistanceMap(distances);
  const stats = new Map<string, AgvStat>();
  /** そのAGVの集計を返す。まだなければ作る */
  const statOf = (agvId: string) => {
    let stat = stats.get(agvId);
    if (!stat) {
      stat = { agvId, secByActivity: emptyActivity(), loadedDistanceMm: 0, emptyDistanceMm: 0, goalChanges: 0 };
      stats.set(agvId, stat);
    }
    return stat;
  };

  for (const s of timeline.segments) statOf(s.agvId).secByActivity[s.activity] += s.endSec - s.startSec;
  for (const p of timeline.passes) {
    const distance = distanceMap.get(edgeKey(p.from, p.to)) ?? 0;
    if (p.loaded) statOf(p.agvId).loadedDistanceMm += distance;
    else statOf(p.agvId).emptyDistanceMm += distance;
  }
  for (const agvId of stats.keys()) {
    statOf(agvId).goalChanges = countGoalChanges(goals.filter((g) => g.agvId === agvId), timeline);
  }
  return [...stats.values()];
}

/** 目的地に着く前に、別の目的地へ変わった回数 */
function countGoalChanges(goals: GoalLog[], timeline: Timeline): number {
  let count = 0;
  for (let i = 1; i < goals.length; i++) {
    const prev = goals[i - 1]!;
    const next = goals[i]!;
    if (prev.goalPointId === null || next.goalPointId === null || prev.goalPointId === next.goalPointId) continue;
    const reached = timeline.segments.some(
      (s) =>
        s.agvId === next.agvId && s.fromPointId === prev.goalPointId &&
        s.endSec > prev.timeSec && s.startSec < next.timeSec,
    );
    if (!reached) count++;
  }
  return count;
}
