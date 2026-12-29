import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeLogs } from "../../analysis/analyzeLogs";
import { buildTimeline } from "../../analysis/timeline/buildTimeline";
import { entriesOf } from "../../log/entriesOf";
import { parseLogFile } from "../../log/parseLogFile";
import { DEFAULT_CONFIG } from "../../pages/setup/validateConfig";
import { createMockMap } from "./mockMap";
import { mockSimulatorApi as api } from "./mockSimulatorApi";
import { simulate } from "./simulate";

describe("simulate", () => {
  it("同じ設定なら同じログになる", () => {
    expect(simulate(DEFAULT_CONFIG)).toEqual(simulate(DEFAULT_CONFIG));
  });

  it("どの台数でも、最後まで動き続けて矛盾のないログを出す", () => {
    for (let agvCount = 1; agvCount <= 8; agvCount++)
      for (let equipmentCount = 1; equipmentCount <= 6; equipmentCount++) {
        const config = { ...DEFAULT_CONFIG, agvCount, equipmentCount, durationMin: 120 };
        const a = analyzeLogs(simulate(config), createMockMap(equipmentCount), config);
        expect(a.warnings).toEqual([]);
        const total = (items: number[]) => items.reduce((x, y) => x + y, 0);
        expect(total([...a.edges, ...a.points].map((p) => p.congestedSec)))
          .toBe(total(a.agvs.map((agv) => agv.secByActivity.congested)));
        expect(a.transports.at(-1)!.droppedOffSec).toBeGreaterThan(config.durationMin * 60 - 900);
      }
  });
});

it("装置の知らせは、すべてAGVの受け渡しと対応する", () => {
  const logs = simulate(DEFAULT_CONFIG);
  const count = (type: string) => entriesOf(logs.entries, "equipment").filter((e) => e.type === type).length;
  const { transfers } = buildTimeline(logs, createMockMap(DEFAULT_CONFIG.equipmentCount).loadPorts);
  expect(transfers.filter((t) => t.result === "failed")).toEqual([]);
  expect(count("workHandedOver")).toBe(transfers.filter((t) => t.result === "pickup").length);
  expect(count("workReceived")).toBe(transfers.filter((t) => t.result === "dropoff").length);
  expect(count("workReceived")).toBeGreaterThan(0);
});

describe("mockSimulatorApi", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  });
  afterEach(() => vi.useRealTimers());

  it("時間とともに進み、現時点までのログだけを返す", async () => {
    const { runId } = await api.start(DEFAULT_CONFIG);
    vi.setSystemTime(10_000);
    expect(await api.getProgress(runId)).toEqual({ state: "running", elapsedSec: 1800, durationSec: 3600 });
    const { endSec, entries } = parseLogFile(await api.getLogFile(runId), 0);
    expect(entries.length).toBeGreaterThan(0);
    expect(endSec).toBeLessThanOrEqual(1800);
    vi.setSystemTime(20_000);
    expect((await api.getProgress(runId)).state).toBe("completed");
  });

  it("中止した時点で止まる", async () => {
    const { runId } = await api.start(DEFAULT_CONFIG);
    vi.setSystemTime(5_000);
    await api.cancel(runId);
    vi.setSystemTime(60_000);
    expect(await api.getProgress(runId)).toMatchObject({ state: "cancelled", elapsedSec: 900 });
  });

  it("存在しない実行はエラーにする", async () => {
    await expect(api.getProgress("none")).rejects.toThrow("見つかりません");
  });
});

it("渋滞に巻き込まれない1台なら、旋回があっても遅れは出ない", () => {
  const config = { ...DEFAULT_CONFIG, agvCount: 1 };
  const a = analyzeLogs(simulate(config), createMockMap(config.equipmentCount), config);
  expect(a.agvs[0]!.secByActivity.turning).toBeGreaterThan(0);
  expect(a.edges.every((e) => e.delaySec === 0)).toBe(true);
});
