import { standardTransferSec } from "../../analysis/stats/equipmentStats";
import type { AgvStatus, SimulationLogs } from "../../types/log";
import type { PointId } from "../../types/map";
import type { SimulationConfig } from "../../types/simulation";
import { createMockMap, headingOf, homeOf, ROUTES, STOCKER_IN, STOCKER_OUT } from "./mockMap";

/**
 * 画面確認用の簡易シミュレータ（1秒刻み、1ポイントに1台）。
 * 実際の配車ロジックを再現するものではない。同じ設定なら毎回同じ結果になる。
 */
interface Agv {
  id: string;
  home: PointId;
  point: PointId;
  next: PointId | null;
  remainingMm: number;
  heading: number;
  /** 旋回が終わる時刻。旋回中でなければnull */
  turnUntil: number | null;
  goal: PointId | null;
  status: AgvStatus;
  /** これから行く受け渡し先。空なら仕事なし */
  stops: PointId[];
  waitUntil: number;
}

const PROCESS_SEC = 240;
const CHARGE_SEC = 60;
const TURN_SEC_PER_90 = 4;

/** 設定どおりにAGVを1秒ずつ動かし、その間のログを作る */
export function simulate(config: SimulationConfig): SimulationLogs {
  const endSec = config.durationMin * 60;
  const map = createMockMap(config.equipmentCount);
  const logs: SimulationLogs = { entries: [], endSec, warnings: [] };
  const random = createRandom(42);
  const routes = createRouter();
  const loadPortAt = new Map(map.loadPorts.map((p) => [p.pointId, p]));
  const occupied = new Set<PointId>();
  const jobs: PointId[][] = [];
  const timers = map.loadPorts.slice(2).map((p, i) => ({ loadPort: p, at: i * 25, type: "receiveReady" as const as "receiveReady" | "unloadReady" }));

  const agvs: Agv[] = Array.from({ length: config.agvCount }, (_, i) => {
    const home = homeOf(i);
    const id = `AGV${i + 1}`;
    occupied.add(home);
    logs.entries.push({ kind: "move", timeSec: 0, agvId: id, pointId: home });
    logs.entries.push({ kind: "status", timeSec: 0, agvId: id, status: "stopped" });
    return { id, home, point: home, next: null, remainingMm: 0, heading: 0, turnUntil: null, goal: null, status: "stopped", stops: [], waitUntil: 0 };
  });

  /** 目的地を変え、変わったときだけログに残す */
  const setGoal = (a: Agv, goal: PointId | null, t: number) => {
    if (a.goal === goal) return;
    a.goal = goal;
    logs.entries.push({ kind: "goal", timeSec: t, agvId: a.id, goalPointId: goal });
  };
  /** 状態を変え、変わったときだけログに残す */
  const setStatus = (a: Agv, status: AgvStatus, t: number) => {
    if (a.status === status) return;
    a.status = status;
    logs.entries.push({ kind: "status", timeSec: t, agvId: a.id, status });
  };

  for (let t = 0; t < endSec; t++) {
    for (let i = timers.length - 1; i >= 0; i--) {
      const timer = timers[i]!;
      if (timer.at > t) continue;
      timers.splice(i, 1);
      logs.entries.push({ kind: "equipment", timeSec: t, equipmentId: timer.loadPort.equipmentId, type: timer.type });
      const point = timer.loadPort.pointId;
      jobs.push(timer.type === "receiveReady" ? [STOCKER_IN, point] : [point, STOCKER_OUT]);
    }

    for (let i = 0; i < jobs.length; ) {
      const pickup = jobs[i]![0]!;
      const free = agvs
        .filter((a) => a.stops.length === 0)
        .sort((a, b) => routes.distance(a.next ?? a.point, pickup) - routes.distance(b.next ?? b.point, pickup))[0];
      if (!free) break;
      free.stops = [...jobs.splice(i, 1)[0]!];
      setGoal(free, pickup, t);
    }

    for (const a of agvs) step(a, t);
  }
  return logs;

  /** AGVを1秒ぶん動かす。旋回・走行・受け渡し・充電のどれかを進め、終わっていれば次のポイントへ向かう */
  function step(a: Agv, t: number): void {
    if (a.next) {
      if (a.turnUntil !== null) {
        if (t < a.turnUntil) return;
        logs.entries.push({ kind: "rotate", timeSec: t, agvId: a.id });
        a.turnUntil = null;
        return;
      }
      a.remainingMm -= config.agvSpeedMmPerSec;
      if (a.remainingMm > 0) return;
      occupied.delete(a.point);
      a.point = a.next;
      a.next = null;
      logs.entries.push({ kind: "move", timeSec: t, agvId: a.id, pointId: a.point });
      if (a.point === a.goal) arriveAtGoal(a, t);
    }
    // 走行中に仕事が決まり、すでに目的地にいる場合
    else if (a.goal === a.point && a.status !== "transferring" && a.waitUntil <= t && a.stops.length > 0) {
      beginTransfer(a, t);
      return;
    } else if (a.status === "transferring") {
      if (t < a.waitUntil) return;
      finishTransfer(a, t);
    } else if (a.status === "charging" && a.stops.length === 0) {
      if (t >= a.waitUntil) setStatus(a, "stopped", t);
      return;
    }
    if (a.goal === null || a.goal === a.point) return;

    const next = routes.next(a.point, a.goal);
    if (occupied.has(next)) {
      setStatus(a, "stopped", t);
      return;
    }
    occupied.add(next);
    a.next = next;
    a.remainingMm = routes.edgeLength(a.point, next);
    setStatus(a, "moving", t);

    const heading = headingOf(a.point, next);
    const diff = Math.abs(heading - a.heading);
    const quarters = Math.min(diff, 4 - diff);
    if (quarters > 0) a.turnUntil = t + quarters * TURN_SEC_PER_90;
    a.heading = heading;
  }

  /** 目的地に着いた。仕事があれば装置の許可を待ち、なければ充電する */
  function arriveAtGoal(a: Agv, t: number): void {
    if (a.stops.length > 0) {
      setStatus(a, "stopped", t);
      a.waitUntil = t + 2 + Math.floor(random() * 6); // 装置の許可が出るまで
    } else {
      setGoal(a, null, t);
      setStatus(a, "charging", t);
      a.waitUntil = t + CHARGE_SEC;
    }
  }

  /** 受け渡しを始める */
  function beginTransfer(a: Agv, t: number): void {
    const loadPort = loadPortAt.get(a.point)!;
    setStatus(a, "transferring", t);
    a.waitUntil = t + Math.ceil(standardTransferSec(loadPort.transferHeightMm, config)) + Math.floor(random() * 5);
  }

  /** 受け渡しを終え、装置の次の知らせを予約して、次の目的地へ向かわせる */
  function finishTransfer(a: Agv, t: number): void {
    const loadPort = loadPortAt.get(a.point)!;
    a.stops.shift();
    const received = a.stops.length === 0; // 搬送の最後 = 装置へワークを渡した
    logs.entries.push({
      kind: "equipment", timeSec: t, equipmentId: loadPort.equipmentId, type: received ? "workReceived" : "workHandedOver",
    });
    if (a.point !== STOCKER_IN && a.point !== STOCKER_OUT) {
      timers.push({
        loadPort,
        at: received ? t + PROCESS_SEC + Math.floor(random() * 60) : t + 10,
        type: received ? "unloadReady" : "receiveReady",
      });
    }
    setGoal(a, a.stops[0] ?? a.home, t);
  }
}

/** 毎回同じ並びになる乱数（0以上1未満） */
function createRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** すべてのポイントの組について、最短の道のりと、次に進むポイントを求めておく */
function createRouter() {
  const points = [...new Set(ROUTES.flatMap((r) => [r.from, r.to]))];
  const length = new Map(ROUTES.map((r) => [`${r.from}>${r.to}`, r.distanceMm]));
  const cost = new Map<string, number>();
  const via = new Map<string, PointId>();
  /** aからbまでの道のり。行けなければ無限大 */
  const get = (a: PointId, b: PointId) => (a === b ? 0 : (cost.get(`${a}>${b}`) ?? Infinity));
  for (const r of ROUTES) {
    cost.set(`${r.from}>${r.to}`, r.distanceMm);
    via.set(`${r.from}>${r.to}`, r.to);
  }
  for (const k of points)
    for (const i of points)
      for (const j of points)
        if (i !== j && get(i, k) + get(k, j) < get(i, j)) {
          cost.set(`${i}>${j}`, get(i, k) + get(k, j));
          via.set(`${i}>${j}`, via.get(`${i}>${k}`)!);
        }
  return {
    distance: get,
    next: (from: PointId, goal: PointId) => via.get(`${from}>${goal}`)!,
    edgeLength: (from: PointId, to: PointId) => length.get(`${from}>${to}`)!,
  };
}
