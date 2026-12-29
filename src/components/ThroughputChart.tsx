import { throughput } from "../analysis/stats/transports";
import type { Transport } from "../types/analysis";

const BUCKET_MIN = 5;

/** 5分ごとの完了件数 */
export function ThroughputChart({ transports, endSec }: { transports: Transport[]; endSec: number }) {
  const counts = throughput(transports, endSec, BUCKET_MIN * 60);
  const max = Math.max(1, ...counts);
  const labelEvery = Math.ceil(counts.length / 6);
  return (
    <div>
      <p className="mb-2 text-xs text-slate-600">{BUCKET_MIN}分ごとの件数（最大 {Math.max(0, ...counts)}件）</p>
      <div className="flex h-40 items-end gap-0.5 border-b border-slate-300">
        {counts.map((count, i) => (
          <div
            key={i} className="flex h-full flex-1 items-end justify-center"
            title={`${i * BUCKET_MIN}〜${(i + 1) * BUCKET_MIN}分：${count}件`}
          >
            <div className="w-full max-w-8 rounded-t bg-[#257de0]" style={{ height: `${(count / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="flex gap-0.5 text-xs text-slate-600">
        {counts.map((_, i) => (
          <span key={i} className="flex-1 overflow-visible whitespace-nowrap">
            {i % labelEvery === 0 ? `${i * BUCKET_MIN}分` : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
