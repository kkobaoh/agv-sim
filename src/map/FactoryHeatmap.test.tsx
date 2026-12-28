import { composeStories } from "@storybook/react-vite";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import * as stories from "./FactoryHeatmap.stories";

// 表示の条件はStorybookと共用する
const Stories = composeStories(stories);
afterEach(cleanup);

it("指標を切り替えられる", () => {
  render(<Stories.五台 />);
  expect(screen.getByRole("img", { name: "通路ごとの渋滞時間" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "通過回数" }));
  expect(screen.getByRole("img", { name: "通路ごとの通過回数" })).toBeTruthy();
});

it("止まったままのAGVは、渋滞時間のときだけポイントに出す", () => {
  render(<Stories.止まったままのAGVあり />);
  expect(screen.getByRole("cell", { name: "304 で停止したまま（AGV3）" })).toBeTruthy();
  const label = "304 で停止したまま（AGV3）：21分0秒";
  fireEvent.click(screen.getByText(label)); // 印を押すと、値を表示する
  expect(screen.getAllByText(label).some((e) => e.tagName === "STRONG")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "通過回数" }));
  expect(screen.queryByText(/停止したまま/)).toBeNull();
});

it("つながらないポイントを警告する", () => {
  render(<Stories.つながらないポイントあり />);
  expect(screen.getByRole("alert").textContent).toContain("位置が決まらないポイント：999");
});

it("距離の矛盾を警告する", () => {
  render(<Stories.距離の矛盾あり />);
  expect(screen.getByRole("alert").textContent).toContain("位置が合いません");
});
