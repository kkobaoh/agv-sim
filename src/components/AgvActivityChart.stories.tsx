import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleAnalysis } from "../stories/sampleData";
import { AgvActivityChart } from "./AgvActivityChart";

const meta = { title: "グラフ/AGVの時間内訳", component: AgvActivityChart } satisfies Meta<typeof AgvActivityChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const 五台: Story = { args: { agvs: sampleAnalysis().agvs } };
export const 八台: Story = { args: { agvs: sampleAnalysis(8).agvs } };
