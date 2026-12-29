import { describe, expect, it } from "vitest";
import { analyzeLogs } from "../analysis/analyzeLogs";
import { createMockMap } from "../api/mock/mockMap";
import { simulate } from "../api/mock/simulate";
import { DEFAULT_CONFIG } from "../pages/setup/validateConfig";
import { formatSimulatorLog } from "./readers/simulatorReader";
import { parseLogFile } from "./parseLogFile";

const text = `2026-12-28 23:59:50.000 START
2026-12-28 23:59:50.000 MOVE AGV1 101
2026-12-28 23:59:50.000 GOAL AGV1 102
2026-12-28 23:59:54.500 ROTATE AGV1
2026-12-29 00:00:02.000 MOVE AGV1 102
2026-12-29 00:00:05.000 STATUS AGV1 transferring
2026-12-29 00:00:18.000 EQUIPMENT 装置1 workHandedOver
2026-12-29 00:00:18.000 GOAL AGV1 -
`;

describe("parseLogFile", () => {
  it("開始のログからの差を経過時間にする（日付をまたいでもよい）", () => {
    expect(parseLogFile(text, 0)).toEqual({
      entries: [
        { kind: "move", timeSec: 0, agvId: "AGV1", pointId: 101 },
        { kind: "goal", timeSec: 0, agvId: "AGV1", goalPointId: 102 },
        { kind: "rotate", timeSec: 4.5, agvId: "AGV1" },
        { kind: "move", timeSec: 12, agvId: "AGV1", pointId: 102 },
        { kind: "status", timeSec: 15, agvId: "AGV1", status: "transferring" },
        { kind: "equipment", timeSec: 28, equipmentId: "装置1", type: "workHandedOver" },
        { kind: "goal", timeSec: 28, agvId: "AGV1", goalPointId: null },
      ],
      endSec: 28,
      warnings: [],
    });
  });

  it("終了のログがなければ、進捗の経過時間と最後の行の遅いほうを終わりとする", () => {
    expect(parseLogFile(text, 60).endSec).toBe(60);
  });

  it("Windowsの改行や、区切りの違う日時も読む", () => {
    const windows = "2026/12/28 09:00:00,250 START\r\n2026/12/28 09:00:00,250 MOVE AGV1 101\r\n2026-12-28T09:00:01 ROTATE AGV1\r\n";
    expect(parseLogFile(windows, 0)).toMatchObject({ entries: [{ kind: "move" }, { kind: "rotate", timeSec: 0.75 }], warnings: [] });
  });

  it("読めない行は飛ばし、数と最初の行を知らせる", () => {
    const broken = `${text}こわれた行\n2026-12-29 00:00:20 STATUS AGV1 flying\n2026-12-29 00:00:21 MOVE AGV1 P1\n2026-12-29 00:00:22 MOVE AGV1\n`;
    const logs = parseLogFile(broken, 0);
    expect(logs.entries).toHaveLength(7);
    expect(logs.warnings).toEqual(["ログに読めない行が4行あります（最初の行：こわれた行）"]);
    expect(analyzeLogs(logs, createMockMap(1), DEFAULT_CONFIG).warnings).toContain(logs.warnings[0]);
  });

  it("行の順が前後していても、時刻の順に並べる", () => {
    const swapped = "2026-12-28 09:00:00 START\n2026-12-28 09:00:00 MOVE AGV1 101\n2026-12-28 09:00:05 MOVE AGV1 103\n2026-12-28 09:00:03 MOVE AGV1 102\n";
    expect(parseLogFile(swapped, 0).entries.map((e) => e.timeSec)).toEqual([0, 3, 5]);
  });

  it("開始のログより前の行は使わず、開始のログの日時を0秒にする", () => {
    const withPreparation = "こわれた行\n2026-12-28 08:50:00 STATUS AGV1 charging\n2026-12-28 09:00:00 START\n2026-12-28 09:00:03 MOVE AGV1 101\n";
    expect(parseLogFile(withPreparation, 0)).toEqual({
      entries: [{ kind: "move", timeSec: 3, agvId: "AGV1", pointId: 101 }], endSec: 3, warnings: [],
    });
  });

  it("開始のログが2つあれば、最初のものを使う", () => {
    const twice = "2026-12-28 09:00:00 START\n2026-12-28 09:00:05 START\n2026-12-28 09:00:08 MOVE AGV1 101\n";
    expect(parseLogFile(twice, 0)).toMatchObject({ entries: [{ timeSec: 8 }], warnings: [expect.stringContaining("読めない行が1行")] });
  });

  it("開始のログがなければ、最初の行を開始とみなして警告する", () => {
    const noStart = "2026-12-28 09:00:00 MOVE AGV1 101\n2026-12-28 09:00:04 ROTATE AGV1\n";
    expect(parseLogFile(noStart, 0)).toMatchObject({
      entries: [{ timeSec: 0 }, { timeSec: 4 }], warnings: ["ログに開始のログがありません。最初の行を開始とみなしました"],
    });
  });

  it("終了のログの日時を終わりとし、そのあとの行は使わない", () => {
    const ended = `${text}2026-12-29 00:00:50 END\n2026-12-29 00:01:00 MOVE AGV1 103\n`;
    const logs = parseLogFile(ended, 0);
    expect(logs).toMatchObject({ endSec: 60, warnings: [] });
    expect(logs.entries).toHaveLength(7);
    expect(parseLogFile(ended, 999).endSec).toBe(60); // 進捗の経過時間より、終了のログを優先する
  });

  it("実行中のモックのログには終了のログがなく、終わったら付く", () => {
    const logs = simulate({ ...DEFAULT_CONFIG, durationMin: 5 });
    expect(formatSimulatorLog(logs, 0, false)).not.toContain("END");
    expect(formatSimulatorLog(logs, 0, true).trimEnd().split("\n").at(-1)).toBe("1970-01-01 00:05:00.000 END");
  });

  it("まだ何も書かれていないログも読める", () => {
    expect(parseLogFile("", 5)).toMatchObject({ endSec: 5, entries: [], warnings: [] });
  });

  it("モックのログは、書き出して読み直しても変わらない", () => {
    const logs = simulate(DEFAULT_CONFIG);
    expect(parseLogFile(formatSimulatorLog(logs, Date.UTC(2026, 11, 28), true), 0)).toEqual(logs);
  });
});
