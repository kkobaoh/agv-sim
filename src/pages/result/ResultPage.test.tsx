import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import * as download from "../../lib/downloadTextFile";
import { formatResultFile, parseResultFile } from "../../resultFile/resultFile";
import { sampleRunData } from "../../stories/sampleData";
import { ResultPage } from "./ResultPage";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const data = sampleRunData();
/** ファイルを選ぶ */
const choose = (text: string) =>
  fireEvent.change(screen.getByLabelText("結果ファイルを開く"), { target: { files: [new File([text], "result.json")] } });

it("実行IDがなければ、ファイルを開くよう案内する", () => {
  render(<ResultPage />);
  expect(screen.getByText(/ダウンロードした結果ファイルを選んでください/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "結果をダウンロード" })).toBeNull();
});

it("結果ファイルを開くと結果を出し、同じ中身をダウンロードできる", async () => {
  const downloadTextFile = vi.spyOn(download, "downloadTextFile").mockImplementation(() => {});
  render(<ResultPage />);
  choose(formatResultFile(data));
  expect(await screen.findByText(/ファイルから表示・完了・1時間0分・AGV 5台・装置 6台/)).toBeTruthy();
  expect(screen.getByText("通路のヒートマップ")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "結果をダウンロード" }));
  const [fileName, text] = downloadTextFile.mock.calls[0]!;
  expect(fileName).toBe("agv-sim-result_agv5_eq6_60min.json");
  expect(parseResultFile(text)).toEqual(data);
});

it("読めないファイルは知らせ、前に開いた結果は残す", async () => {
  render(<ResultPage />);
  choose(formatResultFile(data));
  await screen.findByText(/ファイルから表示/);
  choose("こわれたファイル");
  expect((await screen.findByRole("alert")).textContent).toContain("JSONではありません");
  expect(screen.getByText("通路のヒートマップ")).toBeTruthy();
});
