import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleAnalysis, sampleMap } from "../stories/sampleData";
import { FactoryHeatmap } from "./FactoryHeatmap";

const meta = { title: "マップ/通路のヒートマップ", component: FactoryHeatmap } satisfies Meta<typeof FactoryHeatmap>;
export default meta;
type Story = StoryObj<typeof meta>;

const mapWithIsolatedPoint = { ...sampleMap, points: [...sampleMap.points, { id: 999, panelType: "normal" as const }] };
const wrongDistanceMap = {
  ...sampleMap,
  edges: sampleMap.edges.map((e) => (e.pointA === 101 ? { ...e, distanceMm: 9000 } : e)),
};

const { edges, points } = sampleAnalysis();
const busy = sampleAnalysis(8);

export const 五台: Story = { args: { map: sampleMap, edges, points } };
export const 八台で混雑: Story = { args: { map: sampleMap, edges: busy.edges, points: busy.points } };
export const 止まったままのAGVあり: Story = {
  args: {
    map: sampleMap, edges: busy.edges,
    points: [
      { pointId: 304, congestedSec: 1260, agvIds: ["AGV3"] },
      { pointId: 201, congestedSec: 480, agvIds: ["AGV1", "AGV5"] },
    ],
  },
};
export const つながらないポイントあり: Story = { args: { map: mapWithIsolatedPoint, edges, points } };
export const 距離の矛盾あり: Story = { args: { map: wrongDistanceMap, edges, points } };
