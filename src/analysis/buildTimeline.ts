import type { Activity, AgvSegment, Timeline } from "../types/analysis";
import type { MoveLog, GoalLog, RotationLog, SimulationLogs, StatusLog } from "../types/log";
import type { LoadPort, PointId } from "../types/map";
import { classifyActivity, type AgvSituation } from "./classifyActivity";
import { findHandover, toHandovers, type Handover } from "./handover";

type AgvLog = MoveLog | RotationLog | GoalLog | StatusLog;

/**
 * 瞬間のログを「区間」に変換する。以降の集計はすべてこの結果を使う。
 * AGVはワークを持たない状態から始まるものとし、ワークの有無は装置の知らせで決める。
 */
export function buildTimeline(logs: SimulationLogs, loadPorts: LoadPort[]): Timeline {
  const timeline: Timeline = {
    endSec: logs.endSec, segments: [], passes: [], stuckStops: [], transfers: [], warnings: [],
  };
  const handovers = toHandovers(logs.equipmentEvents, loadPorts);
  // 同じ時刻のログは、この並び順（移動 → 回転 → 目的地 → 状態）で処理する
  const all: AgvLog[] = [...logs.moves, ...logs.rotations, ...logs.goals, ...logs.statuses];
  all.sort((a, b) => a.timeSec - b.timeSec);

  const agvIds = [...new Set(logs.moves.map((l) => l.agvId))].sort();
  for (const agvId of agvIds) {
    trackAgv(agvId, all.filter((l) => l.agvId === agvId), handovers, timeline);
  }
  return timeline;
}

/** ある時点のAGVの状態 */
interface AgvState extends Omit<AgvSituation, "currentPointId"> {
  /** null = 最初の移動ログがまだで、位置が不明 */
  currentPointId: PointId | null;
  statusSinceSec: number;
}

const INITIAL_STATE: AgvState = {
  status: "stopped", statusSinceSec: 0, goalPointId: null, currentPointId: null, loaded: false,
};

/** 1台分のログを順にたどり、ログから次のログまでを1つの区間にする */
function trackAgv(agvId: string, logs: AgvLog[], handovers: Handover[], timeline: Timeline): void {
  let state = INITIAL_STATE;
  let sinceArrival: AgvSegment[] = []; // 直近のポイントに着いてからの区間

  logs.forEach((log, i) => {
    if ("pointId" in log) {
      recordArrival(log, state, sinceArrival, timeline);
      sinceArrival = [];
    }
    if (isRotation(log)) markTurning(sinceArrival);
    if (finishesTransfer(state, log)) state = finishTransfer(log, state, handovers, timeline);

    state = nextState(state, log);
    sinceArrival.push(...toSegments(agvId, state, log.timeSec, logs[i + 1]?.timeSec ?? timeline.endSec));
  });
  recordStuck(agvId, state, sinceArrival, timeline);
}

/** ログを1件反映した、次の状態を返す */
function nextState(state: AgvState, log: AgvLog): AgvState {
  if ("pointId" in log) return { ...state, currentPointId: log.pointId };
  if ("goalPointId" in log) return { ...state, goalPointId: log.goalPointId };
  if (!("status" in log) || log.status === state.status) return state;
  return { ...state, status: log.status, statusSinceSec: log.timeSec };
}

/** 回転のログか。回転には、時刻とAGVのほかに項目がない */
function isRotation(log: AgvLog): boolean {
  return !("pointId" in log || "goalPointId" in log || "status" in log);
}

/** このログで受け渡しが終わるか */
function finishesTransfer(state: AgvState, log: AgvLog): boolean {
  return state.status === "transferring" && "status" in log && log.status !== "transferring";
}

/** 同じ状態が続いた時間を区間にする。位置が不明なときと、長さが0のときは作らない */
function toSegments(agvId: string, state: AgvState, startSec: number, endSec: number): AgvSegment[] {
  const { currentPointId, loaded } = state;
  if (currentPointId === null || endSec <= startSec) return [];
  const activity = classifyActivity({ ...state, currentPointId });
  return [{ agvId, startSec, endSec, fromPointId: currentPointId, activity, loaded }];
}

/** 回転はポイント上で行うので、着いてから回転が終わるまでの走行は、旋回だったことにする */
function markTurning(sinceArrival: AgvSegment[]): void {
  for (const segment of sinceArrival) {
    if (RUNNING.includes(segment.activity)) segment.activity = "turning";
  }
}

/** ポイントに着いたとき、そこまでの通過を記録する */
function recordArrival(log: MoveLog, state: AgvState, sinceArrival: AgvSegment[], timeline: Timeline): void {
  const from = state.currentPointId;
  if (from === null || from === log.pointId) {
    recordStuck(log.agvId, state, sinceArrival, timeline); // 隣へは進んでいない
    return;
  }
  timeline.passes.push({
    agvId: log.agvId,
    from,
    to: log.pointId,
    arriveSec: log.timeSec,
    travelSec: secondsOf(sinceArrival, ["congested", ...RUNNING]),
    congestedSec: secondsOf(sinceArrival, ["congested"]),
    loaded: state.loaded,
  });
  timeline.segments.push(...sinceArrival);
}

/** 次のポイントに着かないまま終わった区間と、その間の渋滞を記録する */
function recordStuck(agvId: string, state: AgvState, sinceArrival: AgvSegment[], timeline: Timeline): void {
  const congestedSec = secondsOf(sinceArrival, ["congested"]);
  if (state.currentPointId !== null && congestedSec > 0) {
    timeline.stuckStops.push({ agvId, pointId: state.currentPointId, congestedSec });
  }
  timeline.segments.push(...sinceArrival);
}

/**
 * 終わった受け渡しを記録し、ワークの有無を装置の知らせに合わせる。
 * 知らせがなければ失敗とみなし、ワークの有無は変えずに警告する
 */
function finishTransfer(log: AgvLog, state: AgvState, handovers: Handover[], timeline: Timeline): AgvState {
  const { currentPointId: pointId, statusSinceSec: startSec } = state;
  if (pointId === null) return state;
  const handover = findHandover(handovers, pointId, startSec, log.timeSec);
  if (!handover) {
    timeline.warnings.push(
      `${log.agvId}: ${pointId} の受け渡しで、装置からワークを渡した・受け取った知らせがありません（${Math.round(log.timeSec)}秒）`,
    );
    return state;
  }
  const kind = handover.agvLoaded ? "pickup" : "dropoff";
  timeline.transfers.push({ agvId: log.agvId, pointId, kind, startSec, endSec: log.timeSec });
  return { ...state, loaded: handover.agvLoaded };
}

/** 走行中とみなす行動 */
const RUNNING: Activity[] = ["loadedRun", "emptyRun"];

/** 指定した行動の区間の、合計の長さ */
function secondsOf(segments: AgvSegment[], activities: Activity[]): number {
  return segments
    .filter((s) => activities.includes(s.activity))
    .reduce((sum, s) => sum + s.endSec - s.startSec, 0);
}
