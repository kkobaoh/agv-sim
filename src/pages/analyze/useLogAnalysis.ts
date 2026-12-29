import { useState } from "react";
import type { RunData } from "../../hooks/watchRun";
import type { AgvSpec } from "../../types/simulation";
import { createRunData, InputFileError } from "./createRunData";

/** 選んだログとマップを読む。読めなければ、前の結果を残したまま error を出す */
export function useLogAnalysis() {
  const [data, setData] = useState<RunData | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** ファイルを読んで、data に入れる */
  const analyze = async (logFile: File, mapFile: File, spec: AgvSpec) => {
    try {
      setData(createRunData(await logFile.text(), await mapFile.text(), spec));
      setError(null);
    } catch (e) {
      setError(e instanceof InputFileError ? e.message : "ファイルを読めませんでした。");
    }
  };
  return { data, error, analyze };
}
