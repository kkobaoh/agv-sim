import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeRun } from "../../analysis/analyzeLogs";
import * as download from "../../lib/downloadTextFile";
import { formatResultFile, parseResultFile } from "../../resultFile/resultFile";
import { sampleRunData } from "../../stories/sampleData";
import { AnalyzePage } from "./AnalyzePage";
import { createRunData } from "./createRunData";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const sample = sampleRunData();
const mapText = JSON.stringify(sample.map);
const spec = { agvSpeedMmPerSec: 500, hoistSpeedMmPerSec: 200, transferFixedSec: 6 };

describe("createRunData", () => {
  it("時間はログの最後の行までとし、完了したものとして扱う", () => {
    const data = createRunData(sample.logText, mapText, spec);
    expect(data).toMatchObject({ spec, map: sample.map, logText: sample.logText });
    expect(data.progress).toEqual({ state: "completed", elapsedSec: 3598, durationSec: 3598 });
  });

  it("シミュレータで出した結果と、同じ解析になる", () => {
    const { summary, edges } = analyzeRun(createRunData(sample.logText, mapText, spec));
    const expected = analyzeRun(sample);
    expect(summary.transportCount).toBe(expected.summary.transportCount);
    expect(edges).toEqual(expected.edges);
  });

  it.each([
    ["JSONでないマップ", sample.logText, "x", "マップファイルを読めません"],
    ["形の違うマップ", sample.logText, '{"points":[]}', "マップファイルを読めません"],
    ["読める行のないログ", "こんにちは\n", mapText, "読める行がありません"],
  ])("%s は知らせる", (_name, logText, map, message) => {
    expect(() => createRunData(logText, map, spec)).toThrow(message);
  });
});

describe("ログの解析画面", () => {
  /** ファイルを選ぶ */
  const choose = (label: string, text: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { files: [new File([text], "file")] } });
  const submit = () => fireEvent.click(screen.getByRole("button", { name: "解析する" }));

  it("ログとマップを選んで解析すると、結果を出す", async () => {
    render(<AnalyzePage />);
    choose("ログファイル（.log）", sample.logText);
    choose("マップファイル（.json）", mapText);
    submit();
    expect(await screen.findByText(/ファイルから表示・完了・.*AGV 5台・装置 8台/)).toBeTruthy();
    expect(screen.getByText("通路のヒートマップ")).toBeTruthy();
    expect(screen.getByRole("button", { name: "結果をダウンロード" })).toBeTruthy();
  });

  it("保存した結果ファイルを選ぶと、すぐに結果を出し、同じ中身をダウンロードできる", async () => {
    const downloadTextFile = vi.spyOn(download, "downloadTextFile").mockImplementation(() => {});
    render(<AnalyzePage />);
    choose("結果ファイル（.json）", formatResultFile(sample));
    expect(await screen.findByText(/ファイルから表示・完了・1時間0分/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "結果をダウンロード" }));
    const [fileName, text] = downloadTextFile.mock.calls[0]!;
    expect(fileName).toBe("agv-sim-result_agv5_eq8_60min.json");
    expect(parseResultFile(text)).toEqual(sample);
  });

  it("読めない結果ファイルは知らせ、前の結果は残す", async () => {
    render(<AnalyzePage />);
    choose("結果ファイル（.json）", formatResultFile(sample));
    await screen.findByText(/ファイルから表示/);
    choose("結果ファイル（.json）", "こわれたファイル");
    expect((await screen.findByRole("alert")).textContent).toContain("JSONではありません");
    expect(screen.getByText("通路のヒートマップ")).toBeTruthy();
  });

  it("ファイルを選んでいなければ、解析しないで知らせる", () => {
    render(<AnalyzePage />);
    submit();
    expect(screen.getAllByText("ファイルを選んでください")).toHaveLength(2);
    expect(screen.getByLabelText("ログファイル（.log）").getAttribute("aria-invalid")).toBe("true");
  });

  it("読めないマップは知らせる", async () => {
    render(<AnalyzePage />);
    choose("ログファイル（.log）", sample.logText);
    choose("マップファイル（.json）", "x");
    submit();
    expect((await screen.findByRole("alert")).textContent).toContain("マップファイルを読めません");
  });
});
