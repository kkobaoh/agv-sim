import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleAnalysis } from "../stories/sampleData";
import { EquipmentTable } from "./EquipmentTable";

const meta = { title: "表/装置の待ち時間", component: EquipmentTable } satisfies Meta<typeof EquipmentTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const 基本: Story = { args: { equipments: sampleAnalysis().equipments } };
