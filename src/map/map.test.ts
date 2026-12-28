import { describe, expect, it } from "vitest";
import { sampleLayout, sampleMap } from "../stories/sampleData";
import type { LayoutFile, MapInfo } from "../types/map";
import { buildLayout } from "./buildLayout";
import { equipmentBody } from "./equipmentBody";
import { edgeLines, pointPositions } from "./geometry";
import { HEAT_COLORS, heatColor, NO_DATA_COLOR } from "./heatScale";
import { pointTiles, tileLines } from "./tiles";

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
  expect(positions.get("C")!.y).toBeCloseTo(66.7, 1);
});

describe("床のパネル", () => {
  const positions = new Map([["A", { x: 0, y: 0 }], ["B", { x: 120, y: 0 }], ["C", { x: 0, y: 60 }], ["D", { x: 80, y: 60 }]]);
  const tiles = pointTiles(positions, [passage("A", "B", 6000), passage("A", "C", 3000)]);
  const tile = (id: string) => tiles.find((t) => t.id === id)!;

  it("隣との真ん中まで広げ、通路のない隣とも重ねない", () => {
    expect(tile("A")).toMatchObject({ x: -50, y: -50, width: 110, height: 80 });
    expect(tile("C")).toMatchObject({ x: -50, y: 30, width: 90, height: 80 }); // 通路のないDは80先
  });

  it("行き止まりは停止ライン、受け渡しは線なし、ほかは十字にする", () => {
    expect(tileLines(tile("A"), false)).toHaveLength(2);
    expect(tileLines(tile("C"), false)).toEqual([{ key: "C:stop", x1: -25, y1: 60, x2: 25, y2: 60 }]);
    expect(tileLines(tile("C"), true)).toEqual([]);
  });

  it("装置の枠は、ほかのポイントがない側へはみ出させる", () => {
    const body = equipmentBody("装置1", tile("A")); // 右と下に通路がある
    expect(body.labelSide).toBe("top");
    expect(body.y).toBeLessThan(tile("A").y);
  });
});

it("値が大きいほど、上の段の色になる", () => {
  expect(heatColor(0, 10)).toBe(NO_DATA_COLOR);
  expect(heatColor(0.1, 10)).toBe(HEAT_COLORS[0]);
  expect(heatColor(10, 10)).toBe(HEAT_COLORS.at(-1));
});
