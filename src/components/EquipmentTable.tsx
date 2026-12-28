import { formatSec } from "../lib/format";
import type { EquipmentStat } from "../types/analysis";

/** 装置ごとの待ち時間と受け渡しの表 */
export function EquipmentTable({ equipments }: { equipments: EquipmentStat[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
        <thead>
          <tr className="text-slate-600">
            <th className="p-2 text-left font-normal">装置</th>
            <th className="p-2 text-left font-normal">ポイント</th>
            <th className="p-2 font-normal">受け取り待ち</th>
            <th className="p-2 font-normal">払い出し待ち</th>
            <th className="p-2 font-normal">受け渡し回数</th>
            <th className="p-2 font-normal">受け渡しの遅れ（平均）</th>
          </tr>
        </thead>
        <tbody>
          {equipments.map((e) => (
            <tr key={e.equipmentId} className="border-t border-slate-200">
              <td className="p-2 text-left font-medium">{e.equipmentId}</td>
              <td className="p-2 text-left">{e.pointIds.join("、")}</td>
              <td className="p-2">{formatSec(e.receiveWaitSec)}</td>
              <td className="p-2">{formatSec(e.unloadWaitSec)}</td>
              <td className="p-2">{e.transferCount}回</td>
              <td className="p-2">{e.avgTransferDelaySec === null ? "—" : `${e.avgTransferDelaySec.toFixed(1)}秒`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
