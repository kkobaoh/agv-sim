import { useState } from "react";
import { parseResultFile, ResultFileError } from "../resultFile/resultFile";
import type { RunData } from "./watchRun";

/** 選んだ結果ファイルを読む。読めなければ、前に開いたものを残したまま error を出す */
export function useResultFile() {
  const [opened, setOpened] = useState<RunData | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** ファイルを読んで、opened に入れる */
  const open = async (file: File) => {
    try {
      setOpened(parseResultFile(await file.text()));
      setError(null);
    } catch (e) {
      setError(e instanceof ResultFileError ? e.message : "結果ファイルを読めませんでした。");
    }
  };
  return { opened, error, open };
}
