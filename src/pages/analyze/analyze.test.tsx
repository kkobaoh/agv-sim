import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { analyzeRun } from "../../analysis/analyzeRun";
import { sampleRunData } from "../../stories/sampleData";
import { AnalyzePage } from "./AnalyzePage";
import { createRunData } from "./createRunData";

afterEach(cleanup);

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
    expect(await screen.findByText(/ログファイルから解析・完了・.*AGV 5台/)).toBeTruthy();
    expect(screen.getByText("通路のヒートマップ")).toBeTruthy();
    expect(screen.getByRole("button", { name: "結果をダウンロード" })).toBeTruthy();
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
