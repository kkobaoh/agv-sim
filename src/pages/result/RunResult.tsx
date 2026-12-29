import { ResultDashboard } from "../../components/ResultDashboard";
import { useAnalysis } from "../../hooks/useSimulationAnalysis";
import type { RunData } from "../../hooks/watchRun";
import { formatSec } from "../../lib/format";
import { downloadResultFile } from "../../resultFile/downloadResultFile";

const STATE_LABEL = { completed: "完了", cancelled: "途中で中止", running: "実行中（途中経過）" };

interface Props {
  data: RunData;
  /** APIから取ったもの以外なら、どこから来たか（例：「ファイルから表示」） */
  source: string | null;
}

/** 実行の概要、結果をダウンロードするボタン、解析の結果 */
export function RunResult({ data, source }: Props) {
  const analysis = useAnalysis(data);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          {source && `${source}・`}
          {STATE_LABEL[data.progress.state]}・{formatSec(data.progress.elapsedSec)}・AGV {analysis.agvs.length}台・装置 {analysis.equipments.length}台
        </p>
        <button
          type="button" onClick={() => downloadResultFile(data, analysis)}
          className="cursor-pointer rounded border border-slate-500 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50"
        >
          結果をダウンロード
        </button>
      </div>
      <ResultDashboard analysis={analysis} map={data.map} />
    </>
  );
}
