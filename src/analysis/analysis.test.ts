import { describe, expect, it } from "vitest";
import type { AgvStatus, SimulationLogs } from "../types/log";
import type { MapInfo } from "../types/map";
import { analyzeLogs } from "./analyzeLogs";
import { buildTimeline } from "./buildTimeline";
import { classifyActivity } from "./classifyActivity";
import { standardTransferSec } from "./equipmentStats";
import { throughput } from "./transports";

const map: MapInfo = {
  pointIds: ["A", "B", "C"],
  pointDistances: [
    { from: "A", to: "B", distanceMm: 1000 },
    { from: "B", to: "C", distanceMm: 2000 },
  ],
  equipments: [
    { id: "EQ-A", pointId: "A", transferHeightMm: 500 },
    { id: "EQ-C", pointId: "C", transferHeightMm: 1000 },
  ],
};
const config = {
  agvCount: 1, equipmentCount: 2, durationMin: 1,
  agvSpeedMmPerSec: 100, hoistSpeedMmPerSec: 100, transferFixedSec: 5,
};
const status = (timeSec: number, s: AgvStatus) => ({ timeSec, agvId: "1", status: s });

/** Aで受け取り → B手前で5秒渋滞 → Cで3秒許可待ち → 受け渡し */
const logs: SimulationLogs = {
  endSec: 100,
  goals: [
    { timeSec: 0, agvId: "1", goalPointId: "A" },
    { timeSec: 15, agvId: "1", goalPointId: "C" },
    { timeSec: 80, agvId: "1", goalPointId: null },
  ],
  moves: [
    { timeSec: 0, agvId: "1", pointId: "A" },
    { timeSec: 30, agvId: "1", pointId: "B" },
    { timeSec: 50, agvId: "1", pointId: "C" },
  ],
  rotations: [],
  statuses: [
    status(0, "transferring"), status(15, "moving"), status(20, "stopped"), status(25, "moving"),
    status(50, "stopped"), status(53, "transferring"), status(80, "stopped"),
  ],
  equipmentEvents: [
    { timeSec: 0, equipmentId: "EQ-A", type: "unloadReady" },
    { timeSec: 15, equipmentId: "EQ-A", type: "workHandedOver" },
    { timeSec: 40, equipmentId: "EQ-C", type: "receiveReady" },
    { timeSec: 80, equipmentId: "EQ-C", type: "workReceived" },
  ],
  warnings: [],
};

describe("classifyActivity", () => {
  const base = { goalPointId: "B", currentPointId: "A", loaded: false };
  it.each([
    ["目的地があって停止", { ...base, status: "stopped" }, "congested"],
    ["目的地に着いて停止", { ...base, status: "stopped", currentPointId: "B" }, "waitingPermit"],
    ["目的地なしで停止", { ...base, status: "stopped", goalPointId: null }, "idle"],
    ["ワークなしで動作", { ...base, status: "moving" }, "emptyRun"],
    ["ワークありで動作", { ...base, status: "moving", loaded: true }, "loadedRun"],
  ] as const)("%s", (_, input, expected) => {
    expect(classifyActivity(input)).toBe(expected);
  });
});

describe("buildTimeline", () => {
  const timeline = buildTimeline(logs, map.equipments);

  it("区間に隙間も重なりもない", () => {
    expect(timeline.segments[0]!.startSec).toBe(0);
    expect(timeline.segments.at(-1)!.endSec).toBe(100);
    timeline.segments.slice(1).forEach((s, i) => expect(s.startSec).toBe(timeline.segments[i]!.endSec));
  });

  it("渋滞は次に着いたポイントまでの通路に付く", () => {
    const congested = timeline.segments.filter((s) => s.activity === "congested");
    expect(congested).toMatchObject([{ fromPointId: "A", startSec: 20, endSec: 25 }]);
    expect(timeline.passes).toMatchObject([
      { from: "A", to: "B", congestedSec: 5 },
      { from: "B", to: "C", congestedSec: 0 },
    ]);
  });

  it("装置が渡したらワークあり、受け取ったらワークなしにする", () => {
    expect(timeline.transfers.map((t) => t.kind)).toEqual(["pickup", "dropoff"]);
    expect(timeline.passes.every((p) => p.loaded)).toBe(true);
    expect(timeline.segments.at(-1)!.loaded).toBe(false);
  });
});

describe("失敗した受け渡し", () => {
  // Aで0〜5秒に失敗し、8秒からやり直して15秒に受け取る
  const retried: SimulationLogs = {
    ...logs,
    statuses: [status(0, "transferring"), status(5, "stopped"), status(8, "transferring"), ...logs.statuses.slice(1)],
  };

  it("回数に入れず、そのあとのワークの有無もずらさない", () => {
    const a = analyzeLogs(retried, map, config);
    expect(a.agvs[0]).toMatchObject({ loadedDistanceMm: 3000, emptyDistanceMm: 0 });
    expect(a.transports).toMatchObject([{ from: "A", to: "C", pickedUpSec: 8, droppedOffSec: 80 }]);
    expect(a.equipments.map((e) => e.transferCount)).toEqual([1, 1]);
  });

  it("装置の知らせがないことを警告する", () => {
    expect(analyzeLogs(retried, map, config).warnings).toEqual([expect.stringMatching(/1: A の受け渡しで.*知らせがありません（5秒）/)]);
  });
});

describe("旋回", () => {
  // Bに30秒で到達し、34秒に回転完了、50秒にCへ到達
  const turned = { ...logs, rotations: [{ timeSec: 34, agvId: "1" }] };

  it("到達から回転完了までを旋回にする", () => {
    const turning = buildTimeline(turned, map.equipments).segments.filter((s) => s.activity === "turning");
    expect(turning).toMatchObject([{ fromPointId: "B", startSec: 30, endSec: 34, loaded: true }]);
  });

  it("旋回の時間は遅れに入れない", () => {
    // B-Cの実績20秒のうち旋回4秒。速度125mm/秒なら標準16秒なので、遅れは0
    const a = analyzeLogs(turned, map, { ...config, agvSpeedMmPerSec: 125 });
    expect(a.edges[1]!.delaySec).toBe(0);
  });

  it("回転前に止まっていた時間は、渋滞のまま残す", () => {
    const timeline = buildTimeline({ ...logs, rotations: [{ timeSec: 27, agvId: "1" }] }, map.equipments);
    const activities = timeline.segments.filter((s) => s.fromPointId === "A").map((s) => s.activity);
    expect(activities).toEqual(["transferring", "turning", "congested", "turning", "loadedRun"]);
  });
});

describe("止まったままのAGV", () => {
  it("次のポイントに着いていない渋滞は、止まっているポイントに付く", () => {
    // Bに30秒で到達し、35秒に停止したまま終わる
    const stuck: SimulationLogs = {
      ...logs,
      moves: logs.moves.slice(0, 2),
      statuses: [...logs.statuses.slice(0, 4), status(35, "stopped")],
      goals: logs.goals.slice(0, 2),
    };
    const a = analyzeLogs(stuck, map, config);
    expect(a.points).toEqual([{ pointId: "B", congestedSec: 65, agvIds: ["1"] }]);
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
    // A-B: 実績15秒 - 標準10秒 = 5秒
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

  it("搬送1回にまとめる", () => {
    expect(a.transports).toEqual([{ agvId: "1", from: "A", to: "C", pickedUpSec: 0, droppedOffSec: 80 }]);
    expect(a.openRequests).toBe(0);
    expect(a.warnings).toEqual([]);
  });

  it("移動ログの抜けを警告する", () => {
    const missing = { ...logs, moves: logs.moves.filter((l) => l.pointId !== "B") };
    expect(analyzeLogs(missing, map, config).warnings).toEqual([expect.stringContaining("隣り合っていません")]);
  });

  it("ワークの有無と装置イベントの矛盾を警告する", () => {
    const wrong = { ...logs, equipmentEvents: [...logs.equipmentEvents, { timeSec: 40, equipmentId: "EQ-C", type: "unloadReady" as const }] };
    expect(analyzeLogs(wrong, map, config).warnings).toEqual([expect.stringContaining("矛盾")]);
  });

  it("応答のない装置イベントを未対応として数える", () => {
    const open = { ...logs, equipmentEvents: [...logs.equipmentEvents, { timeSec: 90, equipmentId: "EQ-A", type: "unloadReady" as const }] };
    const result = analyzeLogs(open, map, config);
    expect(result.openRequests).toBe(1);
    expect(result.equipments[0]!.unloadWaitSec).toBe(10);
  });

  it("着く前に目的地が変わった回数を数える", () => {
    const changed = { ...logs, goals: [...logs.goals.slice(0, 2), { timeSec: 40, agvId: "1", goalPointId: "A" }] };
    expect(analyzeLogs(changed, map, config).agvs[0]!.goalChanges).toBe(1);
  });
});

it("throughput は時間帯ごとに数える", () => {
  const t = (droppedOffSec: number) => ({ agvId: "1", from: "A", to: "C", pickedUpSec: 0, droppedOffSec });
  expect(throughput([t(5), t(9), t(25), t(30)], 30, 10)).toEqual([2, 0, 2]);
});
