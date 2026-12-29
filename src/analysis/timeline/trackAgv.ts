import type { Activity, AgvSegment, GoalChange, Pass, StuckStop, Transfer } from "../../types/timeline";
import type { AgvLog, MoveLog } from "../../types/log";
import type { PointId } from "../../types/map";
import { classifyActivity, type AgvSituation } from "./classifyActivity";
import { sum } from "../../lib/collections";
import { findHandover, type PortEvent } from "./portEvents";

/** AGV1台分の「起きたこと」 */
export interface AgvTrack {
  segments: AgvSegment[];
  passes: Pass[];
  stuckStops: StuckStop[];
  transfers: Transfer[];
  goalChanges: GoalChange[];
}

/** ある時点のAGVの状態 */
interface AgvState extends Omit<AgvSituation, "currentPointId"> {
  /** null = 最初の移動ログがまだで、位置が不明 */
  currentPointId: PointId | null;
  /** 今の状態になった時刻と、そのときの位置 */
  statusSinceSec: number;
  statusSincePointId: PointId | null;
  /** 今の目的地が決まってから、そこにいた時間があるか */
  goalReached: boolean;
}

/** AGVは、止まっていて、ワークを持たない状態から始まるものとする */
const INITIAL_STATE: AgvState = {
  status: "stopped", statusSinceSec: 0, statusSincePointId: null, goalPointId: null, goalReached: false, currentPointId: null, loaded: false,
};

/** 走行中とみなす行動 */
const RUNNING: Activity[] = ["loadedRun", "emptyRun"];

/** 1台分のログを順にたどり、ログから次のログまでを1つの区間にする。ワークの有無は装置の知らせで決める */
export function trackAgv(agvId: string, logs: AgvLog[], portEvents: PortEvent[], endSec: number): AgvTrack {
  const track: AgvTrack = { segments: [], passes: [], stuckStops: [], transfers: [], goalChanges: [] };
  let state = INITIAL_STATE;
  let sinceArrival: AgvSegment[] = []; // 直近のポイントに着いてからの区間

  /** 直近のポイントからの区間を締める。arrival は着いたときの移動ログで、ログの終わりなら null */
  const closeLeg = (arrival: MoveLog | null) => {
    track.passes.push(...passOf(state, sinceArrival, arrival));
    track.stuckStops.push(...stuckStopOf(agvId, state, sinceArrival, arrival));
    track.segments.push(...sinceArrival);
    sinceArrival = [];
  };

  logs.forEach((log, i) => {
    if (log.kind === "move") closeLeg(log);
    if (log.kind === "rotate") sinceArrival = sinceArrival.map(asTurning);
    if (changesGoalBeforeArrival(state, log)) track.goalChanges.push({ agvId, timeSec: log.timeSec });
    if (leavesTransfer(state, log)) {
      const transfer = transferOf(agvId, state, log.timeSec, portEvents);
      track.transfers.push(...transfer);
      state = { ...state, loaded: loadedAfter(state, transfer) };
    }
    state = nextState(state, log);
    const stayed = toSegments(agvId, state, log.timeSec, logs[i + 1]?.timeSec ?? endSec);
    sinceArrival.push(...stayed);
    if (stayed.length > 0 && state.currentPointId === state.goalPointId) state = { ...state, goalReached: true };
  });
  closeLeg(null);
  if (state.status === "transferring") track.transfers.push(...ongoingTransferOf(agvId, state, endSec));
  return track;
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
      return { ...state, status: log.status, statusSinceSec: log.timeSec, statusSincePointId: state.currentPointId };
    case "rotate":
      return state;
  }
}

/** 同じ状態が続いた時間を区間にする。位置が不明なときと、長さが0のときは作らない */
function toSegments(agvId: string, state: AgvState, startSec: number, endSec: number): AgvSegment[] {
  const { currentPointId, loaded } = state;
  if (currentPointId === null || endSec <= startSec) return [];
  const activity = classifyActivity({ ...state, currentPointId });
  return [{ agvId, startSec, endSec, fromPointId: currentPointId, activity, loaded }];
}

/** 回転はポイント上で行うので、着いてから回転が終わるまでの走行は、旋回だったことにする */
function asTurning(segment: AgvSegment): AgvSegment {
  return RUNNING.includes(segment.activity) ? { ...segment, activity: "turning" } : segment;
}

/** このログで、まだ着いていない目的地が、別のポイントへ変わるか */
function changesGoalBeforeArrival(state: AgvState, log: AgvLog): boolean {
  if (log.kind !== "goal" || log.goalPointId === null || state.goalPointId === null) return false;
  return log.goalPointId !== state.goalPointId && !state.goalReached;
}

/** 隣のポイントへ進んだか。同じポイントの移動ログや、最初の位置の知らせは、進んでいない */
function movedTo(state: AgvState, arrival: MoveLog | null): arrival is MoveLog {
  return arrival !== null && state.currentPointId !== null && state.currentPointId !== arrival.pointId;
}

/** 隣のポイントに着いたときの、そこまでの通過。進んでいなければ空 */
function passOf(state: AgvState, sinceArrival: AgvSegment[], arrival: MoveLog | null): Pass[] {
  if (!movedTo(state, arrival)) return [];
  return [{
    agvId: arrival.agvId,
    from: state.currentPointId!,
    to: arrival.pointId,
    arriveSec: arrival.timeSec,
    travelSec: secondsOf(sinceArrival, ["congested", ...RUNNING]),
    congestedSec: secondsOf(sinceArrival, ["congested"]),
    loaded: state.loaded,
  }];
}

/** 隣のポイントへ進まないまま終わった区間の渋滞。進んだときと、渋滞がないときは空 */
function stuckStopOf(agvId: string, state: AgvState, sinceArrival: AgvSegment[], arrival: MoveLog | null): StuckStop[] {
  const congestedSec = secondsOf(sinceArrival, ["congested"]);
  if (movedTo(state, arrival) || state.currentPointId === null || congestedSec === 0) return [];
  return [{ agvId, pointId: state.currentPointId, congestedSec }];
}

/** このログで、受け渡し中の状態が終わるか */
function leavesTransfer(state: AgvState, log: AgvLog): boolean {
  return state.status === "transferring" && log.kind === "status" && log.status !== "transferring";
}

/** 終わった受け渡し。場所は、始まったときにいたポイント。装置の知らせがあれば、その向きが結果になり、なければ失敗。位置が不明なら空 */
function transferOf(agvId: string, state: AgvState, endSec: number, portEvents: PortEvent[]): Transfer[] {
  const { statusSincePointId: pointId, statusSinceSec: startSec, loaded: loadedBefore } = state;
  if (pointId === null) return [];
  const handover = findHandover(portEvents, pointId, startSec, endSec);
  const result = !handover ? "failed" : handover.type === "workHandedOver" ? "pickup" : "dropoff";
  return [{ agvId, pointId, startSec, endSec, result, loadedBefore }];
}

/** ログの終わりで、まだ途中の受け渡し。位置が不明なら空 */
function ongoingTransferOf(agvId: string, state: AgvState, endSec: number): Transfer[] {
  const { statusSincePointId: pointId, statusSinceSec: startSec, loaded: loadedBefore } = state;
  return pointId === null ? [] : [{ agvId, pointId, startSec, endSec, result: "ongoing", loadedBefore }];
}

/** 受け渡しのあと、AGVがワークを持っているか。失敗したときは変わらない */
function loadedAfter(state: AgvState, [transfer]: Transfer[]): boolean {
  if (transfer?.result === "pickup") return true;
  if (transfer?.result === "dropoff") return false;
  return state.loaded;
}

/** 指定した行動の区間の、合計の長さ */
function secondsOf(segments: AgvSegment[], activities: Activity[]): number {
  return sum(segments.filter((s) => activities.includes(s.activity)).map((s) => s.endSec - s.startSec));
}
