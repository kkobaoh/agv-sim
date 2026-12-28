import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { createMockSimulatorApi, type StoredRun } from "../src/api/mock/mockSimulatorApi";
import { parseConfig, type ConfigInput } from "../src/pages/setup/validateConfig";

/** docs/api.md のAPIの仮サーバー。中身はモック。止めると実行の記録は消える */
export function createStubHandler() {
  const runs = new Map<string, StoredRun>();
  const api = createMockSimulatorApi(runs);

  return async (req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> => {
    const path = (req.url ?? "").split("?")[0]!;
    if (!path.startsWith("/api/")) return next();

    const send = (status: number, body?: unknown) => {
      res.statusCode = status;
      if (body === undefined) return void res.end();
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify(body));
    };
    const sendText = (text: string) => {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end(text);
    };
    try {
      if (req.method === "POST" && path === "/api/runs") {
        const { config, message } = readConfig(await readBody(req));
        return config ? send(201, await api.start(config)) : send(400, { message });
      }
      const [, id, name] = /^\/api\/runs\/([^/]+)\/(\w+)$/.exec(path) ?? [];
      if (!id || !name) return send(404, { message: "このURLはありません。" });
      const runId = decodeURIComponent(id);
      if (!runs.has(runId)) {
        return send(404, { message: "この実行は見つかりません。もう一度シミュレーションを開始してください。" });
      }
      switch (`${req.method} ${name}`) {
        case "POST cancel":
          await api.cancel(runId);
          return send(204);
        case "GET config": return send(200, await api.getConfig(runId));
        case "GET map": return send(200, await api.getMap(runId));
        case "GET progress": return send(200, await api.getProgress(runId));
        case "GET logs": return sendText(await api.getLogFile(runId));
        default: return send(404, { message: "このURLはありません。" });
      }
    } catch (e) {
      send(500, { message: e instanceof Error ? e.message : "仮サーバーで失敗しました。" });
    }
  };
}

/** 開発用サーバーとプレビューの /api で、仮サーバーを動かす */
export function stubApi(): Plugin {
  const handler = createStubHandler();
  return {
    name: "stub-api",
    configureServer: (server) => void server.middlewares.use(handler),
    configurePreviewServer: (server) => void server.middlewares.use(handler),
  };
}

/** 画面と同じ決まりで、設定を確かめる */
function readConfig(body: string) {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return { config: null, message: "JSONを読めません。" };
  }
  const input = new Proxy({}, {
    get: (_, key) => String((json as Record<PropertyKey, unknown> | null)?.[key] ?? ""),
  }) as ConfigInput;
  const { config, errors } = parseConfig(input);
  return { config, message: Object.entries(errors).map(([key, e]) => `${key}：${e}`).join("、") };
}

/** リクエストの本文を、最後まで読んで文字にする */
async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}
