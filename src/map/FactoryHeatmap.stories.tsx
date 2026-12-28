import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleAnalysis, sampleLayout, sampleMap } from "../stories/sampleData";
import { FactoryHeatmap } from "./FactoryHeatmap";

const meta = { title: "マップ/通路のヒートマップ", component: FactoryHeatmap } satisfies Meta<typeof FactoryHeatmap>;
export default meta;
type Story = StoryObj<typeof meta>;

const [topLine, ...otherLines] = sampleLayout.lines;
const layoutWithout105 = { lines: [{ ...topLine!, points: ["101", "102", "103", "104"] }, ...otherLines] };
const wrongDistanceMap = {
  ...sampleMap,
  pointDistances: sampleMap.pointDistances.map((d) => (d.from === "101" ? { ...d, distanceMm: 9000 } : d)),
};

const { edges, points } = sampleAnalysis();
const busy = sampleAnalysis(8);

export const 五台: Story = { args: { map: sampleMap, layout: sampleLayout, edges, points } };
export const 八台で混雑: Story = { args: { map: sampleMap, layout: sampleLayout, edges: busy.edges, points: busy.points } };
export const 止まったままのAGVあり: Story = {
  args: {
    map: sampleMap, layout: sampleLayout, edges: busy.edges,
    points: [
      { pointId: "304", congestedSec: 1260, agvIds: ["AGV3"] },
      { pointId: "201", congestedSec: 480, agvIds: ["AGV1", "AGV5"] },
    ],
  },
};
export const 通路の書き忘れあり: Story = { args: { map: sampleMap, layout: layoutWithout105, edges, points } };
export const 距離の矛盾あり: Story = { args: { map: wrongDistanceMap, layout: sampleLayout, edges, points } };
