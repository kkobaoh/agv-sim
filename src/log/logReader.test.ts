import { describe, expect, it } from "vitest";
import type { LogReader } from "./logReader";
import { parseLogFile } from "./parseLogFile";

/** 書式の違うログの例。日時が角かっこの中にあり、関係のない行も混ざる */
const otherReader: LogReader = {
  name: "テスト用",
  readTime: (line) => {
    const match = /^\[(\d+):(\d+):(\d+)\] /.exec(line);
    if (!match) return null;
    const [, hour, minute, second] = match.map(Number);
    return { timeMs: ((hour! * 60 + minute!) * 60 + second!) * 1000, rest: line.slice(match[0].length) };
  },
  startPattern: /^simulation begin$/,
  endPattern: /^simulation end$/,
  unknownLines: "ignore",
  rules: [
    {
      pattern: /^vehicle=(\S+) arrived node=(\S+)$/,
      toEntry: ([, agvId, node], timeSec) =>
        (/^\d+$/.test(node!) ? { kind: "move", timeSec, agvId: agvId!, pointId: Number(node) } : null),
    },
    {
      pattern: /^vehicle=(\S+) state=(RUN|HALT)$/,
      toEntry: ([, agvId, state], timeSec) =>
        ({ kind: "status", timeSec, agvId: agvId!, status: state === "RUN" ? "moving" : "stopped" }),
    },
  ],
};
const otherText = [
  "[08:59:50] vehicle=V1 state=HALT",
  "[09:00:00] simulation begin",
  "[09:00:00] vehicle=V1 arrived node=101",
  "[09:00:00] vehicle=V1 state=RUN",
  "[09:00:03] battery=V1 82%",
  "system started",
  "[09:00:08] vehicle=V1 arrived node=102",
  "[09:00:09] vehicle=V1 arrived node=??",
  "[09:00:30] simulation end",
  "[09:00:40] vehicle=V1 arrived node=103",
].join("\n");

describe("読み取り役の差し替え", () => {
  it("書式の違うログも、同じ形のログになる", () => {
    expect(parseLogFile(otherText, 0, otherReader)).toEqual({
      entries: [
        { kind: "move", timeSec: 0, agvId: "V1", pointId: 101 },
        { kind: "status", timeSec: 0, agvId: "V1", status: "moving" },
        { kind: "move", timeSec: 8, agvId: "V1", pointId: 102 },
      ],
      endSec: 30,
      // 関係のない2行は黙って飛ばし、値のおかしい1行だけを警告する
      warnings: ["ログに読めない行が1行あります（最初の行：[09:00:09] vehicle=V1 arrived node=??）"],
    });
  });
});
