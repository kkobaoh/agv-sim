// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createStubHandler } from "../../dev/stubApi";
import { DEFAULT_CONFIG } from "../pages/setup/validateConfig";
import { createHttpSimulatorApi } from "./httpSimulatorApi";
import { createMockMap } from "./mock/mockMap";

let server: Server;
let origin: string;
beforeAll(async () => {
  const handler = createStubHandler();
  server = createServer((req, res) => void handler(req, res, () => res.end("<html></html>")));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());
const connect = () => createHttpSimulatorApi(`${origin}/api`);

describe("HTTPのAPI", () => {
  it("開始から中止まで、仮サーバーとやり取りできる", async () => {
    const api = connect();
    const { runId } = await api.start(DEFAULT_CONFIG);
    expect(await api.getConfig(runId)).toEqual(DEFAULT_CONFIG);
    expect(await api.getMap(runId)).toEqual(createMockMap(DEFAULT_CONFIG.equipmentCount));
    expect(await api.getProgress(runId)).toMatchObject({ state: "running", durationSec: 3600 });
    await api.cancel(runId);
    expect((await api.getProgress(runId)).state).toBe("cancelled");
    expect(await api.getLogFile(runId)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3} START\n.* MOVE AGV1 501\n/);
  });

  it("サーバーが返したわけを、そのまま知らせる", async () => {
    await expect(connect().getMap("none")).rejects.toThrow("この実行は見つかりません");
    await expect(connect().start({ ...DEFAULT_CONFIG, agvCount: 99 })).rejects.toThrow("agvCount：1〜8");
  });

  it("JSONでない応答と、つながらないことを区別して知らせる", async () => {
    await expect(createHttpSimulatorApi(`${origin}/wrong`).getMap("x")).rejects.toThrow("応答を読めません");
    await expect(createHttpSimulatorApi("http://127.0.0.1:1/api").getMap("x")).rejects.toThrow("つながりません");
  });
});
