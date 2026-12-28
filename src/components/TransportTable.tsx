import { formatSec } from "../lib/format";
import type { Transport } from "../types/analysis";

/** 完了した搬送の一覧 */
export function TransportTable({ transports }: { transports: Transport[] }) {
  if (transports.length === 0) return <p className="text-sm text-slate-600">完了した搬送はありません。</p>;
  return (
    <div className="max-h-96 overflow-auto">
      <table className="w-full whitespace-nowrap text-sm tabular-nums">
        <thead className="sticky top-0 bg-white text-left text-slate-600">
          <tr>
            {["AGV", "受け取り", "受け渡し", "開始", "完了", "搬送時間"].map((h) => <th key={h} className="p-2 font-normal">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {transports.map((t) => (
            <tr key={`${t.agvId}-${t.pickedUpSec}`} className="border-t border-slate-200">
              <td className="p-2">{t.agvId}</td>
              <td className="p-2">{t.from}</td>
              <td className="p-2">{t.to}</td>
              <td className="p-2">{formatSec(t.pickedUpSec)}</td>
              <td className="p-2">{formatSec(t.droppedOffSec)}</td>
              <td className="p-2">{formatSec(t.droppedOffSec - t.pickedUpSec)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
