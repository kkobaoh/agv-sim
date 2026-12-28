import { describe, expect, it } from "vitest";
import { sampleLayout, sampleMap } from "../stories/sampleData";
import type { LayoutFile, MapInfo } from "../types/map";
import { buildLayout } from "./buildLayout";
import { edgeLines, panelRect, pointPositions } from "./geometry";
import { HEAT_COLORS, heatColor, NO_DATA_COLOR } from "./heatScale";

// A -3000- B
// |        |
// 2000    2000
// |        |
// C -3000- D
const passage = (from: string, to: string, distanceMm: number) => ({ from, to, distanceMm });
const map: MapInfo = {
  pointIds: ["A", "B", "C", "D"],
  pointDistances: [passage("A", "B", 3000), passage("C", "D", 3000), passage("A", "C", 2000), passage("B", "D", 2000)],
  equipments: [],
};
const file: LayoutFile = {
  lines: [
    { direction: "right", points: ["A", "B"] },
    { direction: "right", points: ["C", "D"] },
    { direction: "down", points: ["A", "C"] },
    { direction: "down", points: ["B", "D"] },
  ],
};

describe("buildLayout", () => {
  it("向きと距離から、不揃いな間隔のまま位置を決める", () => {
    const { layout, problems } = buildLayout(file, map);
    expect(Object.fromEntries(layout)).toEqual({
      A: { x: 0, y: 0 }, B: { x: 3000, y: 0 }, C: { x: 0, y: 2000 }, D: { x: 3000, y: 2000 },
    });
    expect(problems).toEqual([]);
  });

  it("一周して位置が合わなければ知らせる", () => {
    const wrong = { ...map, pointDistances: [passage("A", "B", 9000), ...map.pointDistances.slice(1)] };
    expect(buildLayout(file, wrong).problems).toEqual([expect.stringContaining("位置が合いません")]);
  });

  it("書き忘れた通路と、位置が決まらないポイントを知らせる", () => {
    expect(buildLayout({ lines: file.lines.slice(0, 1) }, map).problems).toEqual([
      expect.stringContaining("C–D"), expect.stringContaining("A–C"), expect.stringContaining("B–D"),
      "位置が決まらないポイント：C、D",
    ]);
  });

  it("APIにない通路を知らせる", () => {
    const extra: LayoutFile = { lines: [...file.lines, { direction: "right", points: ["A", "D"] }] };
    expect(buildLayout(extra, map).problems).toEqual(["A–D：APIに距離がありません"]);
  });

  it("最初の通路が間違っていても、残りの位置は決める", () => {
    const { layout, problems } = buildLayout({ lines: [{ direction: "right", points: ["A", "D"] }, ...file.lines] }, map);
    expect(layout.size).toBe(4);
    expect(problems).toEqual(["A–D：APIに距離がありません"]);
    // 先頭のIDの書き間違い
    const typo = buildLayout({ lines: [{ direction: "right", points: ["X", "B"] }, ...file.lines.slice(1)] }, map);
    expect(typo.layout.size).toBe(4);
  });

  it("サンプルの layout.json はAPIの情報と合っている", () => {
    expect(buildLayout(sampleLayout, sampleMap).problems).toEqual([]);
  });
});

it("縮尺をそろえて通路とパネルの位置を計算する", () => {
  const positions = pointPositions(buildLayout(file, map).layout, map.pointDistances);
  const [ab] = edgeLines(map.pointDistances, positions);
  expect(ab).toEqual({ key: "A|B", x1: 0, y1: 0, x2: 100, y2: 0 });
  expect(panelRect(ab!)).toEqual({ x: -17, y: -17, width: 134, height: 34 });
  expect(positions.get("C")!.y).toBeCloseTo(66.7, 1);
});

it("値が大きいほど、上の段の色になる", () => {
  expect(heatColor(0, 10)).toBe(NO_DATA_COLOR);
  expect(heatColor(0.1, 10)).toBe(HEAT_COLORS[0]);
  expect(heatColor(10, 10)).toBe(HEAT_COLORS.at(-1));
});
