import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MAX_AGV, MAX_EQUIPMENT } from "../../api/mock/mockMap";
import { SetupPage } from "./SetupPage";
import { BASIC_FIELDS, DEFAULT_CONFIG } from "./validateConfig";

afterEach(cleanup);
const submit = () => fireEvent.click(screen.getByRole("button", { name: "シミュレーションを開始" }));

it("入力した設定で開始する", async () => {
  const start = vi.fn().mockResolvedValue({ runId: "r1" });
  const onStarted = vi.fn();
  render(<SetupPage start={start} onStarted={onStarted} />);
  fireEvent.change(screen.getByLabelText("AGVの台数"), { target: { value: "3" } });
  submit();
  await waitFor(() => expect(onStarted).toHaveBeenCalledWith("r1"));
  expect(start).toHaveBeenCalledWith({ ...DEFAULT_CONFIG, agvCount: 3 });
});

it.each(["", "0", "9", "2.5", "abc"])("AGVの台数が「%s」なら開始しない", (value) => {
  const start = vi.fn();
  render(<SetupPage start={start} onStarted={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("AGVの台数"), { target: { value } });
  submit();
  expect(start).not.toHaveBeenCalled();
  expect(screen.getByLabelText("AGVの台数").getAttribute("aria-invalid")).toBe("true");
});

it("開始に失敗したら知らせて、もう一度押せる", async () => {
  render(<SetupPage start={() => Promise.reject(new Error())} onStarted={vi.fn()} />);
  submit();
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>("button").disabled).toBe(false);
});

it("台数の上限がモックのマップと合っている", () => {
  expect(BASIC_FIELDS.slice(0, 2).map((f) => f.max)).toEqual([MAX_AGV, MAX_EQUIPMENT]);
});
