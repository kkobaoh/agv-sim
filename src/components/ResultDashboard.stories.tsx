import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleAnalysis, sampleLayout, sampleMap } from "../stories/sampleData";
import { ResultDashboard } from "./ResultDashboard";

const meta = { title: "画面/結果ダッシュボード", component: ResultDashboard } satisfies Meta<typeof ResultDashboard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const 基本: Story = { args: { analysis: sampleAnalysis(), map: sampleMap, layout: sampleLayout } };
export const 警告あり: Story = {
  args: {
    analysis: { ...sampleAnalysis(), warnings: ["AGV1: T1→T3 は隣り合っていません（120秒、移動ログの抜けの可能性）"] },
    map: sampleMap,
    layout: sampleLayout,
  },
};
