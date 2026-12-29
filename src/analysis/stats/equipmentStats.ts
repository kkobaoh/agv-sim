import type { EquipmentStat } from "../../types/analysis";
import type { Timeline, TransferRequest } from "../../types/timeline";
import type { LoadPort, MapInfo } from "../../types/map";
import type { AgvSpec } from "../../types/simulation";
import { groupBy, sum } from "../../lib/collections";

/** 標準の受け渡し時間 = 高さの往復 + 固定時間 */
export function standardTransferSec(heightMm: number, spec: AgvSpec): number {
  return (heightMm * 2) / spec.hoistSpeedMmPerSec + spec.transferFixedSec;
}

/** 装置ごとに、AGVを待った時間と、受け渡しの遅れを集計する。ロードポートが複数ある装置は、合わせて1行にする */
export function equipmentStats(timeline: Timeline, map: MapInfo, spec: AgvSpec): EquipmentStat[] {
  const portsByEquipment = groupBy(map.loadPorts, (p) => p.equipmentId);
  return [...portsByEquipment].map(([equipmentId, ports]) => {
    const requests = timeline.requests.filter((r) => r.equipmentId === equipmentId);
    const delays = ports.flatMap((port) => transferDelaySecs(port, timeline, spec));
    return {
      equipmentId,
      pointIds: ports.map((p) => p.pointId),
      receiveWaitSec: waitSec(requests.filter((r) => r.type === "receiveReady"), timeline.endSec),
      unloadWaitSec: waitSec(requests.filter((r) => r.type === "unloadReady"), timeline.endSec),
      transferCount: delays.length,
      avgTransferDelaySec: delays.length > 0 ? sum(delays) / delays.length : null,
    };
  });
}

/** 知らせてから受け渡しが始まるまでの合計。始まっていなければ、ログの終わりまで待ったとみなす */
function waitSec(requests: TransferRequest[], endSec: number): number {
  return sum(requests.map((r) => (r.answeredBy?.startSec ?? endSec) - r.timeSec));
}

/** そのロードポートで終わった受け渡し1回ごとの、標準の時間からの遅れ。標準の時間は高さで変わる */
function transferDelaySecs({ pointId, transferHeightMm }: LoadPort, timeline: Timeline, spec: AgvSpec): number[] {
  const standardSec = standardTransferSec(transferHeightMm, spec);
  return timeline.transfers
    .filter((t) => t.pointId === pointId && (t.result === "pickup" || t.result === "dropoff"))
    .map((t) => t.endSec - t.startSec - standardSec);
}
