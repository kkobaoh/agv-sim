import type { Activity, AgvSegment, Timeline } from "../types/analysis";
import { entriesOf } from "../log/entriesOf";
import type { AgvLog, MoveLog, SimulationLogs } from "../types/log";
import type { LoadPort, PointId } from "../types/map";
import { classifyActivity, type AgvSituation } from "./classifyActivity";
import { findRequests } from "./requests";
import { findHandover, toHandovers, type Handover } from "./handover";

/**
 * 瞬間のログを、区間や通過などの「起きたこと」に変換する。以降の集計はすべてこの結果を使う。
 * AGVはワークを持たない状態から始まるものとし、ワークの有無は装置の知らせで決める。
 */
export function buildTimeline(logs: SimulationLogs, loadPorts: LoadPort[]): Timeline {
  const timeline: Timeline = {
    endSec: logs.endSec, segments: [], passes: [], stuckStops: [],
    transfers: [], failedTransfers: [], goalChanges: [], requests: [],
  };
  const equipmentLogs = entriesOf(logs.entries, "equipment");
  const handovers = toHandovers(equipmentLogs, loadPorts);
  const agvLogs = logs.entries.filter((entry) => entry.kind !== "equipment");
  const agvIds = [...new Set(entriesOf(logs.entries, "move").map((l) => l.agvId))].sort();
  for (const agvId of agvIds) {
    trackAgv(agvId, agvLogs.filter((l) => l.agvId === agvId), handovers, timeline);
  }
  timeline.requests = loadPorts.flatMap((loadPort) => findRequests(loadPort, equipmentLogs, timeline.segments));
  return timeline;
}

/** ある時点のAGVの状態 */
interface AgvState extends Omit<AgvSituation, "currentPointId"> {
  /** null = 最初の移動ログがまだで、位置が不明 */
  currentPointId: PointId | null;
  statusSinceSec: number;
  /** 今の目的地が決まってから、そこにいた時間があるか */
  goalReached: boolean;
}

const INITIAL_STATE: AgvState = {
  status: "stopped", statusSinceSec: 0, goalPointId: null, goalReached: false, currentPointId: null, loaded: false,
};

/** 1台分のログを順にたどり、ログから次のログまでを1つの区間にする */
function trackAgv(agvId: string, logs: AgvLog[], handovers: Handover[], timeline: Timeline): void {
  let state = INITIAL_STATE;
  let sinceArrival: AgvSegment[] = []; // 直近のポイントに着いてからの区間

  logs.forEach((log, i) => {
    if (log.kind === "move") {
      recordArrival(log, state, sinceArrival, timeline);
      sinceArrival = [];
    }
    if (log.kind === "rotate") markTurning(sinceArrival);
    if (finishesTransfer(state, log)) state = finishTransfer(log, state, handovers, timeline);

    if (changesGoalBeforeArrival(state, log)) timeline.goalChanges.push({ agvId, timeSec: log.timeSec });

    state = nextState(state, log);
    const stayed = toSegments(agvId, state, log.timeSec, logs[i + 1]?.timeSec ?? timeline.endSec);
    sinceArrival.push(...stayed);
    if (stayed.length > 0 && state.currentPointId === state.goalPointId) state = { ...state, goalReached: true };
  });
  recordStuck(agvId, state, sinceArrival, timeline);
}

/** ログを1件反映した、次の状態を返す */
function nextState(state: AgvState, log: AgvLog): AgvState {
  switch (log.kind) {
    case "move":
      return { ...state, currentPointId: log.pointId };
    case "goal":
      return { ...state, goalPointId: log.goalPointId, goalReached: false };
    case "status":
      if (log.status === state.status) return state;
      return { ...state, status: log.status, statusSinceSec: log.timeSec };
    case "rotate":
      return state;
  }
}

/** このログで、まだ着いていない目的地が、別のポイントへ変わるか */
function changesGoalBeforeArrival(state: AgvState, log: AgvLog): boolean {
  if (log.kind !== "goal" || log.goalPointId === null || state.goalPointId === null) return false;
  return log.goalPointId !== state.goalPointId && !state.goalReached;
}

/** このログで受け渡しが終わるか */
function finishesTransfer(state: AgvState, log: AgvLog): boolean {
  return state.status === "transferring" && log.kind === "status" && log.status !== "transferring";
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
 * 知らせがなければ失敗として記録し、ワークの有無は変えない
 */
function finishTransfer(log: AgvLog, state: AgvState, handovers: Handover[], timeline: Timeline): AgvState {
  const { currentPointId: pointId, statusSinceSec: startSec } = state;
  if (pointId === null) return state;
  const handover = findHandover(handovers, pointId, startSec, log.timeSec);
  if (!handover) {
    timeline.failedTransfers.push({ agvId: log.agvId, pointId, endSec: log.timeSec });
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
