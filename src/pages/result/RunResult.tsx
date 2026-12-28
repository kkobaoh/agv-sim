import { ResultDashboard } from "../../components/ResultDashboard";
import { useAnalysis } from "../../hooks/useSimulationAnalysis";
import type { RunData } from "../../hooks/watchRun";
import { formatSec } from "../../lib/format";

const STATE_LABEL = { completed: "完了", cancelled: "途中で中止", running: "実行中（途中経過）" };

interface Props {
  data: RunData;
  /** APIから取ったもの以外なら、どこから来たか（例：「ファイルから表示」） */
  source: string | null;
}

/** 実行の概要と、解析の結果 */
export function RunResult({ data, source }: Props) {
  const analysis = useAnalysis(data);
  const { progress, config } = data;
  return (
    <>
      <p className="text-sm text-slate-600">
        {source && `${source}・`}
        {STATE_LABEL[progress.state]}・{formatSec(progress.elapsedSec)}・AGV {config.agvCount}台・装置 {config.equipmentCount}台
      </p>
      <ResultDashboard analysis={analysis} map={data.map} />
    </>
  );
}
