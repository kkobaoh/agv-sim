import type { Meta, StoryObj } from "@storybook/react-vite";

import { KpiCard } from "./KpiCard";

const meta = { title: "部品/数値カード", component: KpiCard } satisfies Meta<typeof KpiCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const 基本: Story = { args: { label: "完了した搬送", value: "84件" } };
export const 補足あり: Story = { args: { label: "平均搬送時間", value: "3分12秒", note: "最大 6分40秒" } };
