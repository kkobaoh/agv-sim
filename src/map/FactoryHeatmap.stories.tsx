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

export const 五台: Story = { args: { map: sampleMap, layout: sampleLayout, edges: sampleAnalysis().edges } };
export const 八台で混雑: Story = { args: { map: sampleMap, layout: sampleLayout, edges: sampleAnalysis(8).edges } };
export const 通路の書き忘れあり: Story = { args: { map: sampleMap, layout: layoutWithout105, edges: sampleAnalysis().edges } };
export const 距離の矛盾あり: Story = { args: { map: wrongDistanceMap, layout: sampleLayout, edges: sampleAnalysis().edges } };
