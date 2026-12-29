import { useState } from "react";
import { FileReadError } from "../lib/fileReadError";
import type { RunData } from "./watchRun";

/** 選んだファイルから、実行の情報を読む。読めなければ、前に読んだものを残したまま error を出す */
export function useLoadedRun() {
  const [data, setData] = useState<RunData | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** read でファイルを読み、結果を data に入れる */
  const load = async (read: () => Promise<RunData>) => {
    try {
      setData(await read());
      setError(null);
    } catch (e) {
      setError(e instanceof FileReadError ? e.message : "ファイルを読めませんでした。");
    }
  };
  return { data, error, load };
}
