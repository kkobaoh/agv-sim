import { describe, expect, it } from "vitest";
import { analyzeRun } from "../analysis/analyzeLogs";
import { sampleRunData } from "../stories/sampleData";
import { resultFileName } from "./downloadResultFile";
import { formatResultFile, parseResultFile } from "./resultFile";

const data = sampleRunData();
/** ファイルの中身の一部を書き換える */
const edit = (change: (file: Record<string, any>) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const file = JSON.parse(formatResultFile(data));
  change(file);
  return JSON.stringify(file);
};

describe("結果ファイル", () => {
  it("書いたものを読むと、元の情報に戻り、解析の結果も変わらない", () => {
    const restored = parseResultFile(formatResultFile(data));
    expect(restored).toEqual(data);
    expect(analyzeRun(restored)).toEqual(analyzeRun(data));
  });

  it("ファイル名に、AGVと装置の台数、時間を入れる", () => {
    expect(resultFileName(analyzeRun(data))).toBe("agv-sim-result_agv5_eq8_60min.json");
  });

  it.each([
    ["JSONでない", "MOVE AGV1 101", "JSONではありません"],
    ["JSONだがオブジェクトでない", "null", "このアプリの結果ファイルではありません"],
    ["ほかのアプリのJSON", '{"name":"x"}', "このアプリの結果ファイルではありません"],
    ["版が違う", edit((f) => { f.version = 99; }), "版（99）に対応していません"],
    ["マップがない", edit((f) => { delete f.map; }), "中身が壊れています"],
    ["ポイントのIDが文字", edit((f) => { f.map.points[0].id = "101"; }), "中身が壊れています"],
    ["知らないパネルの種類", edit((f) => { f.map.points[0].panelType = "x"; }), "中身が壊れています"],
    ["エッジの距離がない", edit((f) => { delete f.map.edges[3].distanceMm; }), "中身が壊れています"],
    ["性能の値が文字", edit((f) => { f.spec.agvSpeedMmPerSec = "500"; }), "中身が壊れています"],
    ["ロードポートの向きがない", edit((f) => { delete f.map.loadPorts[0].type; }), "中身が壊れています"],
    ["ログが文字でない", edit((f) => { f.log = null; }), "中身が壊れています"],
    ["進捗の状態が違う", edit((f) => { f.progress.state = "done"; }), "中身が壊れています"],
  ])("%s ファイルは開かない", (_name, text, message) => {
    expect(() => parseResultFile(text)).toThrow(message);
  });
});
