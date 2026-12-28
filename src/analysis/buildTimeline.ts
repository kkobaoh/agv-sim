import type { AgvSegment, Pass, Timeline, Transfer } from "../types/analysis";
import type { AgvStatus, SimulationLogs } from "../types/log";
import { classifyActivity } from "./classifyActivity";
import { nextLoaded } from "./loadState";

type AgvEvent =
  | { timeSec: number; kind: "goal"; value: string | null }
  | { timeSec: number; kind: "arrival"; value: string }
  | { timeSec: number; kind: "rotation" }
  | { timeSec: number; kind: "status"; value: AgvStatus };

/**
 * 瞬間のログを「区間」に変換する。以降の集計はすべてこの結果を使う。
 * AGVはワークを持たない状態から始まるものとする。
 */
export function buildTimeline(logs: SimulationLogs): Timeline {
  const agvIds = [...new Set(logs.arrivals.map((l) => l.agvId))].sort();
  const timeline: Timeline = { endSec: logs.endSec, segments: [], passes: [], transfers: [] };

  for (const agvId of agvIds) {
    const own = <T extends { agvId: string }>(items: T[]) => items.filter((l) => l.agvId === agvId);
    const events: AgvEvent[] = [
      ...own(logs.arrivals).map((l) => ({ timeSec: l.timeSec, kind: "arrival" as const, value: l.pointId })),
      ...own(logs.rotations).map((l) => ({ timeSec: l.timeSec, kind: "rotation" as const })),
      ...own(logs.goals).map((l) => ({ timeSec: l.timeSec, kind: "goal" as const, value: l.goalPointId })),
      ...own(logs.statuses).map((l) => ({ timeSec: l.timeSec, kind: "status" as const, value: l.status })),
    ].sort((a, b) => a.timeSec - b.timeSec);
    trackAgv(agvId, events, timeline);
  }
  return timeline;
}

function trackAgv(agvId: string, events: AgvEvent[], out: Timeline): void {
  let point: string | null = null; // 最初の到達ログまでは位置が不明
  let goal: string | null = null;
  let status: AgvStatus = "stopped";
  let loaded = false;
  let since = 0;
  let transferStart = 0;
  let sincePoint: AgvSegment[] = []; // 直近のポイント到達以降の区間

  const closeSegment = (until: number) => {
    if (point !== null && until > since) {
      const segment: AgvSegment = {
        agvId, startSec: since, endSec: until, fromPointId: point, toPointId: null,
        goalPointId: goal, status, loaded,
        activity: classifyActivity({ status, goalPointId: goal, currentPointId: point, loaded }),
      };
      out.segments.push(segment);
      sincePoint.push(segment);
    }
    since = until;
  };

  for (const e of events) {
    closeSegment(e.timeSec);
    if (e.kind === "goal") {
      goal = e.value;
    } else if (e.kind === "rotation") {
      // 回転はポイント上で行うので、到達してから回転が終わるまでの「動作中」は旋回だったとわかる
      for (const s of sincePoint) if (s.status === "moving") s.activity = "turning";
    } else if (e.kind === "status") {
      if (status !== "transferring" && e.value === "transferring") transferStart = e.timeSec;
      if (status === "transferring" && e.value !== "transferring" && point !== null) {
        const transfer: Transfer = {
          agvId, pointId: point, kind: loaded ? "dropoff" : "pickup",
          startSec: transferStart, endSec: e.timeSec,
        };
        out.transfers.push(transfer);
      }
      loaded = nextLoaded(loaded, status, e.value);
      status = e.value;
    } else {
      if (point !== null && point !== e.value) {
        for (const s of sincePoint) s.toPointId = e.value;
        out.passes.push(toPass(agvId, point, e.value, e.timeSec, loaded, sincePoint));
      }
      point = e.value;
      sincePoint = [];
    }
  }
  closeSegment(out.endSec);
}

function toPass(
  agvId: string, from: string, to: string, arriveSec: number, loaded: boolean, segments: AgvSegment[],
): Pass {
  let travelSec = 0;
  let congestedSec = 0;
  for (const s of segments) {
    const sec = s.endSec - s.startSec;
    if (s.activity === "loadedRun" || s.activity === "emptyRun" || s.activity === "congested") travelSec += sec;
    if (s.activity === "congested") congestedSec += sec;
  }
  return { agvId, from, to, arriveSec, travelSec, congestedSec, loaded };
}
