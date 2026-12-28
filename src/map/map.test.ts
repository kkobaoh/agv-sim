import { describe, expect, it } from "vitest";
import { sampleMap } from "../stories/sampleData";
import type { Edge, MapInfo, PanelType } from "../types/map";
import { buildLayout } from "./buildLayout";
import { edgeLines, pointPositions } from "./geometry";
import { HEAT_COLORS, heatColor, NO_DATA_COLOR } from "./heatScale";
import { loadPortBody } from "./loadPortBody";
import { pointTiles, tileLines } from "./tiles";

// 1 -3000- 2
// |        |
// 2000    2000
// |        |
// 3 -3000- 4
const LEFT = 270; // Bから見てAが左 = BはAの右
const ABOVE = 0; // Bから見てAが上 = BはAの下
const edge = (pointA: number, pointB: number, angleDeg: number, distanceMm: number): Edge =>
  ({ pointA, pointB, angleDeg, distanceMm, direction: "both" });
const point = (id: number, panelType: PanelType = "normal") => ({ id, panelType });
const map: MapInfo = {
  points: [point(1), point(2), point(3), point(4)],
  edges: [edge(1, 2, LEFT, 3000), edge(3, 4, LEFT, 3000), edge(1, 3, ABOVE, 2000), edge(2, 4, ABOVE, 2000)],
  loadPorts: [],
};

describe("buildLayout", () => {
  it("角度と距離から、不揃いな間隔のまま位置を決める", () => {
    const { layout, problems } = buildLayout(map);
    expect(Object.fromEntries(layout)).toEqual({
      1: { x: 0, y: 0 }, 2: { x: 3000, y: 0 }, 3: { x: 0, y: 2000 }, 4: { x: 3000, y: 2000 },
    });
    expect(problems).toEqual([]);
  });

  it("角度はBから見たAの向きで、北が0の時計回り", () => {
    const place = (angleDeg: number) =>
      buildLayout({ points: [point(1), point(2)], edges: [edge(1, 2, angleDeg, 1000)], loadPorts: [] }).layout.get(2);
    expect(place(0)).toEqual({ x: 0, y: 1000 }); // Aが上なので、Bは下
    expect(place(90)).toEqual({ x: -1000, y: 0 }); // Aが右なので、Bは左
    expect(place(180)).toEqual({ x: 0, y: -1000 });
    expect(place(315)).toEqual({ x: 707, y: 707 }); // 斜め
  });

  it("AとBを逆に書いても、角度を合わせれば同じ位置になる", () => {
    const flipped = { ...map, edges: [map.edges[0]!, edge(4, 3, 90, 3000), ...map.edges.slice(2)] };
    expect(buildLayout(flipped)).toEqual(buildLayout(map));
  });

  it("一周して位置が合わなければ知らせる", () => {
    const wrong = { ...map, edges: [edge(1, 2, LEFT, 9000), ...map.edges.slice(1)] };
    expect(buildLayout(wrong).problems).toEqual([expect.stringContaining("位置が合いません")]);
  });

  it("つながらないポイントと、一覧にない番号を知らせる", () => {
    const wrong = { ...map, points: [point(1), point(2), point(3), point(5)] };
    expect(buildLayout(wrong).problems).toEqual(["4：ポイントの一覧にありません", "位置が決まらないポイント：5"]);
  });

  it("モックのマップに矛盾はない", () => {
    expect(buildLayout(sampleMap).problems).toEqual([]);
  });
});

it("縮尺をそろえて通路の位置を計算する", () => {
  const positions = pointPositions(buildLayout(map).layout, map.edges);
  const [first] = edgeLines(map.edges, positions);
  expect(first).toEqual({ key: "1|2", x1: 0, y1: 0, x2: 100, y2: 0 });
  expect(positions.get(3)!.y).toBeCloseTo(66.7, 1);
});

describe("床のパネル", () => {
  const positions = new Map([[1, { x: 0, y: 0 }], [2, { x: 120, y: 0 }], [3, { x: 0, y: 60 }], [4, { x: 80, y: 60 }]]);
  const tileMap: MapInfo = {
    points: [point(1), point(2, "transfer"), point(3, "standby"), point(4)],
    edges: [edge(1, 2, LEFT, 6000), edge(1, 3, ABOVE, 3000)],
    loadPorts: [{ id: "装置1", equipmentId: "装置1", type: "both", pointId: 2, transferHeightMm: 1000 }],
  };
  const tiles = pointTiles(tileMap, positions);
  const tile = (id: number) => tiles.find((t) => t.id === id)!;

  it("隣との真ん中まで広げ、通路のない隣とも重ねない", () => {
    expect(tile(1)).toMatchObject({ x: -50, y: -50, width: 110, height: 80 });
    expect(tile(3)).toMatchObject({ x: -50, y: 30, width: 90, height: 80 }); // 通路のない4は80先
  });

  it("通常は十字、待機は停止ライン、受け渡しは線なしにする", () => {
    expect(tileLines(tile(1))).toHaveLength(2);
    expect(tileLines(tile(2))).toEqual([]);
    expect(tileLines(tile(3))).toEqual([{ key: "3:stop", x1: -25, y1: 60, x2: 25, y2: 60 }]);
  });

  it("ロードポートの枠は、ほかのポイントがない側へはみ出させる", () => {
    const body = loadPortBody("装置1", tile(1)); // 右と下に通路がある
    expect(body.labelSide).toBe("top");
    expect(body.y).toBeLessThan(tile(1).y);
  });
});

it("値が大きいほど、上の段の色になる", () => {
  expect(heatColor(0, 10)).toBe(NO_DATA_COLOR);
  expect(heatColor(0.1, 10)).toBe(HEAT_COLORS[0]);
  expect(heatColor(10, 10)).toBe(HEAT_COLORS.at(-1));
});
