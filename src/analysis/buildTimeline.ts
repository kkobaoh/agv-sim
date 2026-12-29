import type { Timeline } from "../types/analysis";
import { entriesOf } from "../log/entriesOf";
import type { SimulationLogs } from "../types/log";
import type { LoadPort } from "../types/map";
import { toPortEvents } from "./portEvents";
import { findRequests } from "./requests";
import { trackAgv } from "./trackAgv";

/**
 * 瞬間のログを、区間や通過などの「起きたこと」に変換する。以降の集計はすべてこの結果を使う。
 * AGVごとにログをたどり、その結果を合わせる
 */
export function buildTimeline(logs: SimulationLogs, loadPorts: LoadPort[]): Timeline {
  const portEvents = toPortEvents(entriesOf(logs.entries, "equipment"), loadPorts);
  const agvLogs = logs.entries.filter((entry) => entry.kind !== "equipment");
  const agvIds = [...new Set(entriesOf(logs.entries, "move").map((move) => move.agvId))].sort();
  const tracks = agvIds.map((agvId) => trackAgv(agvId, agvLogs.filter((l) => l.agvId === agvId), portEvents, logs.endSec));
  const transfers = tracks.flatMap((track) => track.transfers);
  return {
    endSec: logs.endSec,
    segments: tracks.flatMap((track) => track.segments),
    passes: tracks.flatMap((track) => track.passes),
    stuckStops: tracks.flatMap((track) => track.stuckStops),
    transfers,
    goalChanges: tracks.flatMap((track) => track.goalChanges),
    requests: findRequests(loadPorts, portEvents, transfers),
  };
}
