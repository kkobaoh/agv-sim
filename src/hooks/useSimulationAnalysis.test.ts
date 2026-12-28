import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { simulatorApi } from "../api";
import { createMockMap } from "../api/mock/mockMap";
import { simulate } from "../api/mock/simulate";
import { formatLogFile } from "../log/formatLogFile";
import { DEFAULT_CONFIG } from "../pages/setup/validateConfig";
import type { SimulationProgress } from "../types/simulation";
import { useSimulationAnalysis } from "./useSimulationAnalysis";

const progressOf = (state: SimulationProgress["state"]) => ({ state, elapsedSec: 60, durationSec: 3600 });
/** 時間を進め、その間の通信も終わらせる */
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", async () => new Response('{"lines":[]}'));
  vi.spyOn(simulatorApi, "getConfig").mockResolvedValue(DEFAULT_CONFIG);
  vi.spyOn(simulatorApi, "getMap").mockResolvedValue(createMockMap(1));
  vi.spyOn(simulatorApi, "getLogFile").mockResolvedValue(formatLogFile(simulate({ ...DEFAULT_CONFIG, durationMin: 5 }), 0));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("実行中は1秒ごとに取り直し、終わったら止める", async () => {
  const getProgress = vi.spyOn(simulatorApi, "getProgress")
    .mockResolvedValueOnce(progressOf("running")).mockResolvedValue(progressOf("completed"));
  const { result } = renderHook(() => useSimulationAnalysis("run-1"));
  await advance(0);
  expect(result.current.data?.progress.state).toBe("running");
  expect(result.current.analysis).not.toBeNull();
  await advance(1000);
  expect(result.current.data?.progress.state).toBe("completed");
  await advance(5000);
  expect(getProgress).toHaveBeenCalledTimes(2);
});

it("途中の通信エラーは知らせ、次に取れたら消す", async () => {
  vi.spyOn(simulatorApi, "getProgress")
    .mockResolvedValueOnce(progressOf("running")).mockRejectedValueOnce(new Error("切れました")).mockResolvedValue(progressOf("completed"));
  const { result } = renderHook(() => useSimulationAnalysis("run-1"));
  await advance(0);
  await advance(1000);
  expect(result.current.error).toBe("切れました");
  expect(result.current.data).not.toBeNull(); // 前の表示は残す
  await advance(1000);
  expect(result.current.error).toBeNull();
  expect(result.current.data?.progress.state).toBe("completed");
});

it("設定を読めなければ、知らせて終わる", async () => {
  vi.spyOn(simulatorApi, "getConfig").mockRejectedValue(new Error("見つかりません"));
  const getProgress = vi.spyOn(simulatorApi, "getProgress");
  const { result } = renderHook(() => useSimulationAnalysis("run-1"));
  await advance(5000);
  expect(result.current.error).toBe("見つかりません");
  expect(getProgress).not.toHaveBeenCalled();
});

it("実行IDがなければ知らせる", () => {
  const { result } = renderHook(() => useSimulationAnalysis(null));
  expect(result.current.error).toBe("実行IDが指定されていません。");
});

it("画面を離れたら取り直さない", async () => {
  const getProgress = vi.spyOn(simulatorApi, "getProgress").mockResolvedValue(progressOf("running"));
  const { unmount } = renderHook(() => useSimulationAnalysis("run-1"));
  await advance(0);
  unmount();
  await advance(5000);
  expect(getProgress).toHaveBeenCalledTimes(1);
});
