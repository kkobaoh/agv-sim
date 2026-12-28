import type { Activity, AgvSegment, Timeline } from "../types/analysis";
import type { AgvStatus, ArrivalLog, GoalLog, RotationLog, SimulationLogs, StatusLog } from "../types/log";
import { classifyActivity } from "./classifyActivity";

type AgvLog = ArrivalLog | RotationLog | GoalLog | StatusLog;

/**
 * 瞬間のログを「区間」に変換する。以降の集計はすべてこの結果を使う。
 * AGVはワークを持たない状態から始まるものとする。
 */
export function buildTimeline(logs: SimulationLogs): Timeline {
  const timeline: Timeline = { endSec: logs.endSec, segments: [], passes: [], stuckStops: [], transfers: [] };
  // 同じ時刻のログは、この並び順（到達 → 回転 → 目的地 → 状態）で処理する
  const all: AgvLog[] = [...logs.arrivals, ...logs.rotations, ...logs.goals, ...logs.statuses];
  all.sort((a, b) => a.timeSec - b.timeSec);

  const agvIds = [...new Set(logs.arrivals.map((l) => l.agvId))].sort();
  for (const agvId of agvIds) trackAgv(agvId, all.filter((l) => l.agvId === agvId), timeline);
  return timeline;
}

/** 1台分のログを順にたどり、ログとログの間を1つの区間にする */
function trackAgv(agvId: string, logs: AgvLog[], out: Timeline): void {
  let point: string | null = null; // 最初の到達ログまでは位置が不明
  let goal: string | null = null;
  let status: AgvStatus = "stopped";
  let loaded = false;
  let since = 0;
  let transferStart = 0;
  let leg: AgvSegment[] = []; // 直近のポイントに着いてからの区間

  const closeSegment = (until: number) => {
    if (point !== null && until > since) {
      const activity = classifyActivity({ status, goalPointId: goal, currentPointId: point, loaded });
      leg.push({ agvId, startSec: since, endSec: until, fromPointId: point, activity, loaded });
    }
    since = until;
  };
  /** nextPoint = 着いたポイント。null はログの終わり */
  const closeLeg = (nextPoint: string | null, arriveSec: number) => {
    const congestedSec = secondsOf(leg, ["congested"]);
    if (point !== null && nextPoint !== null && nextPoint !== point) {
      const travelSec = congestedSec + secondsOf(leg, ["loadedRun", "emptyRun"]);
      out.passes.push({ agvId, from: point, to: nextPoint, arriveSec, travelSec, congestedSec, loaded });
    } else if (point !== null && congestedSec > 0) {
      out.stuckStops.push({ agvId, pointId: point, congestedSec });
    }
    out.segments.push(...leg);
    leg = [];
  };

  for (const log of logs) {
    const { timeSec } = log;
    closeSegment(timeSec);

    if ("pointId" in log) {
      closeLeg(log.pointId, timeSec);
      point = log.pointId;
    } else if ("goalPointId" in log) {
      goal = log.goalPointId;
    } else if ("status" in log) {
      if (log.status === status) continue;
      if (log.status === "transferring") transferStart = timeSec;
      if (status === "transferring") {
        const kind = loaded ? "dropoff" : "pickup";
        if (point !== null) out.transfers.push({ agvId, pointId: point, kind, startSec: transferStart, endSec: timeSec });
        loaded = !loaded; // 受け渡しが終わるたびに、ワークの有無が入れ替わる
      }
      status = log.status;
    } else {
      // 回転はポイント上で行うので、到達してから回転が終わるまでの走行は旋回だったとわかる
      for (const s of leg) if (s.activity === "loadedRun" || s.activity === "emptyRun") s.activity = "turning";
    }
  }
  closeSegment(out.endSec);
  closeLeg(null, out.endSec);
}

const secondsOf = (segments: AgvSegment[], activities: Activity[]) =>
  segments.filter((s) => activities.includes(s.activity)).reduce((sum, s) => sum + s.endSec - s.startSec, 0);
