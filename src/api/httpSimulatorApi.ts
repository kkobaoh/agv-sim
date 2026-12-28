import type { SimulatorApi } from "./simulatorApi";

const TIMEOUT_MS = 30_000;

/** docs/api.md のAPIにつなぐ */
export function createHttpSimulatorApi(base: string): SimulatorApi {
  /** サーバーに送る。つながらないときと、エラーの応答のときは、画面に出す文で例外にする */
  const request = async (path: string, init?: RequestInit): Promise<Response> => {
    let res: Response;
    try {
      res = await fetch(`${base}${path}`, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
      throw new Error("シミュレータのサーバーにつながりません。");
    }
    if (!res.ok) throw new Error((await messageIn(res)) ?? `サーバーがエラーを返しました（${res.status}）。`);
    return res;
  };
  /** 実行の情報を1つ取る */
  const get = async <T>(runId: string, name: string): Promise<T> => {
    const res = await request(`${runPath(runId)}/${name}`);
    return readJson<T>(res);
  };

  return {
    async start(config) {
      const res = await request("/runs", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(config),
      });
      return readJson(res);
    },
    async cancel(runId) {
      await request(`${runPath(runId)}/cancel`, { method: "POST" });
    },
    getConfig: (runId) => get(runId, "config"),
    getMap: (runId) => get(runId, "map"),
    getProgress: (runId) => get(runId, "progress"),
    async getLogFile(runId) {
      const res = await request(`${runPath(runId)}/logs`);
      return res.text();
    },
  };
}

/** 実行ごとのURL */
const runPath = (runId: string) => `/runs/${encodeURIComponent(runId)}`;

/** 応答をJSONとして読む */
async function readJson<T>(res: Response): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch {
    throw new Error("サーバーの応答を読めません。APIのURL（VITE_API_BASE）を確かめてください。");
  }
}

/** エラーの応答 { "message": "…" } の中身。その形でなければnull */
async function messageIn(res: Response): Promise<string | null> {
  try {
    const { message } = (await res.json()) as { message?: unknown };
    return typeof message === "string" ? message : null;
  } catch {
    return null;
  }
}
