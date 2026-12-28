import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleAnalysis } from "../stories/sampleData";
import { TransportTable } from "./TransportTable";

const meta = { title: "表/搬送履歴", component: TransportTable } satisfies Meta<typeof TransportTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const 基本: Story = { args: { transports: sampleAnalysis().transports } };
export const 履歴なし: Story = { args: { transports: [] } };
