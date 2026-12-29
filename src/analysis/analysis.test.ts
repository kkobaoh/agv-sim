import { describe, expect, it } from "vitest";
import type { AgvStatus, EquipmentEventType, LogEntry, SimulationLogs } from "../types/log";
import type { MapInfo } from "../types/map";
import { analyzeLogs } from "./analyzeLogs";
import { buildTimeline } from "./timeline/buildTimeline";
import { classifyActivity } from "./timeline/classifyActivity";
import { standardTransferSec } from "./stats/equipmentStats";
import { throughput } from "./stats/transports";

const map: MapInfo = {
  points: [
    { id: 1, panelType: "transfer" },
    { id: 2, panelType: "normal" },
    { id: 3, panelType: "transfer" },
  ],
  edges: [
    { pointA: 1, pointB: 2, angleDeg: 270, distanceMm: 1000, direction: "both" },
    { pointA: 2, pointB: 3, angleDeg: 270, distanceMm: 2000, direction: "both" },
  ],
  loadPorts: [
    { id: "EQ-A", equipmentId: "EQ-A", type: "both", pointId: 1, transferHeightMm: 500 },
    { id: "EQ-C", equipmentId: "EQ-C", type: "both", pointId: 3, transferHeightMm: 1000 },
  ],
};
const config = {
  agvCount: 1, equipmentCount: 2, durationMin: 1,
  agvSpeedMmPerSec: 100, hoistSpeedMmPerSec: 100, transferFixedSec: 5,
};
const move = (timeSec: number, pointId: number): LogEntry => ({ kind: "move", timeSec, agvId: "1", pointId });
const rotate = (timeSec: number): LogEntry => ({ kind: "rotate", timeSec, agvId: "1" });
const goal = (timeSec: number, goalPointId: number | null): LogEntry => ({ kind: "goal", timeSec, agvId: "1", goalPointId });
const status = (timeSec: number, s: AgvStatus): LogEntry => ({ kind: "status", timeSec, agvId: "1", status: s });
const equipment = (timeSec: number, equipmentId: string, type: EquipmentEventType): LogEntry =>
  ({ kind: "equipment", timeSec, equipmentId, type });

/** 1で受け取り → 2の手前で5秒渋滞 → 3で3秒許可待ち → 受け渡し */
const logs: SimulationLogs = {
  entries: [
    move(0, 1), goal(0, 1), status(0, "transferring"), equipment(0, "EQ-A", "unloadReady"),
    equipment(15, "EQ-A", "workHandedOver"), goal(15, 3), status(15, "moving"),
    status(20, "stopped"),
    status(25, "moving"),
    move(30, 2),
    equipment(40, "EQ-C", "receiveReady"),
    move(50, 3), status(50, "stopped"),
    status(53, "transferring"),
    equipment(80, "EQ-C", "workReceived"), goal(80, null), status(80, "stopped"),
  ],
  endSec: 100,
  warnings: [],
};
/** ログを足して、時刻の順に並べ直す */
const add = (...extra: LogEntry[]): SimulationLogs =>
  ({ ...logs, entries: [...logs.entries, ...extra].sort((a, b) => a.timeSec - b.timeSec) });

describe("classifyActivity", () => {
  const base = { goalPointId: 2, currentPointId: 1, loaded: false };
  it.each([
    ["目的地があって停止", { ...base, status: "stopped" }, "congested"],
    ["目的地に着いて停止", { ...base, status: "stopped", currentPointId: 2 }, "waitingPermit"],
    ["目的地なしで停止", { ...base, status: "stopped", goalPointId: null }, "idle"],
    ["ワークなしで動作", { ...base, status: "moving" }, "emptyRun"],
    ["ワークありで動作", { ...base, status: "moving", loaded: true }, "loadedRun"],
  ] as const)("%s", (_, input, expected) => {
    expect(classifyActivity(input)).toBe(expected);
  });
});

describe("buildTimeline", () => {
  const timeline = buildTimeline(logs, map.loadPorts);

  it("区間に隙間も重なりもない", () => {
    expect(timeline.segments[0]!.startSec).toBe(0);
    expect(timeline.segments.at(-1)!.endSec).toBe(100);
    timeline.segments.slice(1).forEach((s, i) => expect(s.startSec).toBe(timeline.segments[i]!.endSec));
  });

  it("渋滞は次に着いたポイントまでの通路に付く", () => {
    const congested = timeline.segments.filter((s) => s.activity === "congested");
    expect(congested).toMatchObject([{ fromPointId: 1, startSec: 20, endSec: 25 }]);
    expect(timeline.passes).toMatchObject([
      { from: 1, to: 2, congestedSec: 5 },
      { from: 2, to: 3, congestedSec: 0 },
    ]);
  });

  it("装置が渡したらワークあり、受け取ったらワークなしにする", () => {
    expect(timeline.transfers.map((t) => t.result)).toEqual(["pickup", "dropoff"]);
    expect(timeline.passes.every((p) => p.loaded)).toBe(true);
    expect(timeline.segments.at(-1)!.loaded).toBe(false);
  });
});

describe("失敗した受け渡し", () => {
  // 1で0〜5秒に失敗し、8秒からやり直して15秒に受け取る
  const retried = add(status(5, "stopped"), status(8, "transferring"));

  it("回数に入れず、そのあとのワークの有無もずらさない", () => {
    const a = analyzeLogs(retried, map, config);
    expect(a.agvs[0]).toMatchObject({ loadedDistanceMm: 3000, emptyDistanceMm: 0 });
    expect(a.transports).toMatchObject([{ from: 1, to: 3, pickedUpSec: 8, droppedOffSec: 80 }]);
    expect(a.equipments.map((e) => e.transferCount)).toEqual([1, 1]);
  });

  it("失敗も、ログの終わりで途中のものも、受け渡しとして記録する", () => {
    const cut = { ...retried, entries: retried.entries.filter((e) => e.timeSec <= 53), endSec: 60 };
    const transfers = buildTimeline(cut, map.loadPorts).transfers;
    expect(transfers.map((t) => [t.pointId, t.startSec, t.endSec, t.result, t.loadedBefore])).toEqual([
      [1, 0, 5, "failed", false], [1, 8, 15, "pickup", false], [3, 53, 60, "ongoing", true],
    ]);
  });

  it("「受け渡しが終わった」の行が欠けても、始まったポイントの受け渡しとして数える", () => {
    // 15秒の「走行中」が欠けると、受け渡し中のまま2へ進んだように見える
    const lost = { ...logs, entries: logs.entries.filter((e) => !(e.kind === "status" && e.timeSec === 15)) };
    const [first] = buildTimeline(lost, map.loadPorts).transfers;
    expect(first).toMatchObject({ pointId: 1, startSec: 0, endSec: 20, result: "pickup" });
  });

  it("装置の知らせがないことを警告する", () => {
    expect(analyzeLogs(retried, map, config).warnings).toEqual([expect.stringMatching(/1: 1 の受け渡しで.*知らせがありません（5秒）/)]);
  });
});

describe("旋回", () => {
  // 2に30秒で到達し、34秒に回転完了、50秒に3へ到達
  const turned = add(rotate(34));

  it("到達から回転完了までを旋回にする", () => {
    const turning = buildTimeline(turned, map.loadPorts).segments.filter((s) => s.activity === "turning");
    expect(turning).toMatchObject([{ fromPointId: 2, startSec: 30, endSec: 34, loaded: true }]);
  });

  it("旋回の時間は遅れに入れない", () => {
    // 2-3の実績20秒のうち旋回4秒。速度125mm/秒なら標準16秒なので、遅れは0
    const a = analyzeLogs(turned, map, { ...config, agvSpeedMmPerSec: 125 });
    expect(a.edges[1]!.delaySec).toBe(0);
  });

  it("回転前に止まっていた時間は、渋滞のまま残す", () => {
    const timeline = buildTimeline(add(rotate(27)), map.loadPorts);
    const activities = timeline.segments.filter((s) => s.fromPointId === 1).map((s) => s.activity);
    expect(activities).toEqual(["transferring", "turning", "congested", "turning", "loadedRun"]);
  });
});

describe("止まったままのAGV", () => {
  it("次のポイントに着いていない渋滞は、止まっているポイントに付く", () => {
    // 2に30秒で到達し、35秒に停止したまま終わる
    const stuck = { ...logs, entries: [...logs.entries.filter((e) => e.timeSec <= 30), status(35, "stopped")] };
    const a = analyzeLogs(stuck, map, config);
    expect(a.points).toEqual([{ pointId: 2, congestedSec: 65, agvIds: ["1"] }]);
    // 通路とポイントの合計が、AGVの内訳の渋滞と一致する
    expect(a.edges[0]!.congestedSec + 65).toBe(a.agvs[0]!.secByActivity.congested);
  });

  it("目的地で許可を待っているだけなら出さない", () => {
    expect(analyzeLogs(logs, map, config).points).toEqual([]);
  });
});

describe("analyzeLogs", () => {
  const a = analyzeLogs(logs, map, config);

  it("通路ごとの通過回数・渋滞・遅れを出す", () => {
    // 1-2: 実績15秒 - 標準10秒 = 5秒
    expect(a.edges[0]).toMatchObject({ passCount: 1, congestedSec: 5, delaySec: 5 });
    expect(a.edges[1]).toMatchObject({ passCount: 1, congestedSec: 0, delaySec: 0 });
  });

  it("AGVの時間内訳の合計が経過時間と一致する", () => {
    const agv = a.agvs[0]!;
    expect(Object.values(agv.secByActivity).reduce((x, y) => x + y, 0)).toBe(100);
    expect(agv.secByActivity).toMatchObject({ waitingPermit: 3, congested: 5, idle: 20 });
    expect(agv).toMatchObject({ loadedDistanceMm: 3000, emptyDistanceMm: 0, goalChanges: 0 });
  });

  it("装置の待ち時間と受け渡しの遅れを出す", () => {
    expect(standardTransferSec(1000, config)).toBe(25);
    expect(a.equipments[1]).toMatchObject({ receiveWaitSec: 13, transferCount: 1, avgTransferDelaySec: 2 });
  });

  it("ロードとアンロードが1対の装置は、知らせの向きでロードポートを決め、1台にまとめる", () => {
    // 同じ装置EQの、取り出し口が1、入れ口が3
    const pairMap: MapInfo = {
      ...map,
      loadPorts: [
        { id: "EQ-OUT", equipmentId: "EQ", type: "unload", pointId: 1, transferHeightMm: 500 },
        { id: "EQ-IN", equipmentId: "EQ", type: "load", pointId: 3, transferHeightMm: 1000 },
      ],
    };
    const renamed = logs.entries.map((e) => (e.kind === "equipment" ? { ...e, equipmentId: "EQ" } : e));
    const pair = analyzeLogs({ ...logs, entries: renamed }, pairMap, config);
    expect(pair.transports).toEqual(a.transports);
    expect(pair.warnings).toEqual([]);
    expect(pair.equipments).toEqual([{
      equipmentId: "EQ", pointIds: [1, 3], receiveWaitSec: 13, unloadWaitSec: 0, transferCount: 2,
      avgTransferDelaySec: (a.equipments[0]!.avgTransferDelaySec! + a.equipments[1]!.avgTransferDelaySec!) / 2,
    }]);
  });

  it("向きの合うロードポートのない知らせは、数えない", () => {
    const loadOnly = { ...map, loadPorts: map.loadPorts.map((p) => ({ ...p, type: "load" as const })) };
    const result = analyzeLogs(logs, loadOnly, config);
    expect(result.transports).toEqual([]); // 取り出した知らせを使えないので、受け取りが成り立たない
    expect(result.warnings[0]).toContain("知らせがありません");
  });

  it("搬送1回にまとめる", () => {
    expect(a.transports).toEqual([{ agvId: "1", from: 1, to: 3, pickedUpSec: 0, droppedOffSec: 80 }]);
    expect(a.summary.openRequestCount).toBe(0);
    expect(a.warnings).toEqual([]);
  });

  it("全体の成績をまとめる", () => {
    expect(a.summary).toEqual({
      transportCount: 1, openRequestCount: 0, avgTransportSec: 80, maxTransportSec: 80,
      emptyRunRatio: 0, congestedSec: 5, congestedRatio: 0.05,
    });
    const empty = analyzeLogs({ entries: [], endSec: 0, warnings: [] }, map, config).summary;
    expect(empty).toMatchObject({ avgTransportSec: null, emptyRunRatio: null, congestedRatio: null });
  });

  it("移動ログの抜けを警告する", () => {
    const missing = { ...logs, entries: logs.entries.filter((e) => !(e.kind === "move" && e.pointId === 2)) };
    expect(analyzeLogs(missing, map, config).warnings).toEqual([expect.stringContaining("隣り合っていません")]);
  });

  it("ワークの有無と装置イベントの矛盾を警告する", () => {
    const wrong = add(equipment(40, "EQ-C", "unloadReady"));
    expect(analyzeLogs(wrong, map, config).warnings).toEqual([expect.stringContaining("矛盾")]);
  });

  it("応答のない装置イベントを未対応として数える", () => {
    const open = add(equipment(90, "EQ-A", "unloadReady"));
    const result = analyzeLogs(open, map, config);
    expect(result.summary.openRequestCount).toBe(1);
    expect(result.equipments[0]!.unloadWaitSec).toBe(10);
  });

  it("着く前に目的地が変わった回数を数える", () => {
    const changed = add(goal(40, 1));
    expect(analyzeLogs(changed, map, config).agvs[0]!.goalChanges).toBe(1);
  });
});

it("throughput は時間帯ごとに数える", () => {
  const t = (droppedOffSec: number) => ({ agvId: "1", from: 1, to: 3, pickedUpSec: 0, droppedOffSec });
  expect(throughput([t(5), t(9), t(25), t(30)], 30, 10)).toEqual([2, 0, 2]);
});
