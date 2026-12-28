import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleAnalysis } from "../stories/sampleData";
import { ThroughputChart } from "./ThroughputChart";

const meta = { title: "グラフ/完了件数の推移", component: ThroughputChart } satisfies Meta<typeof ThroughputChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const 基本: Story = { args: sampleAnalysis() };
export const 完了なし: Story = { args: { transports: [], endSec: 3600 } };
