import type { Meta, StoryObj } from "@storybook/react-vite";

import { SetupPage } from "./SetupPage";

const meta = { title: "画面/シミュレーション設定", component: SetupPage } satisfies Meta<typeof SetupPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const 基本: Story = { args: { start: async () => ({ runId: "sample" }), onStarted: () => {} } };
export const 開始に失敗: Story = {
  args: { start: () => Promise.reject(new Error("通信エラー")), onStarted: () => {} },
};
