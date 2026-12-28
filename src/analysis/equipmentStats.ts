import type { EquipmentStat, Timeline, Transfer, TransferRequest } from "../types/analysis";
import type { MapInfo } from "../types/map";
import { sum } from "./collections";

export interface TransferSpec {
  hoistSpeedMmPerSec: number;
  transferFixedSec: number;
}

/** 標準の受け渡し時間 = 高さの往復 + 固定時間 */
export function standardTransferSec(heightMm: number, spec: TransferSpec): number {
  return (heightMm * 2) / spec.hoistSpeedMmPerSec + spec.transferFixedSec;
}

/** ロードポートごとに、AGVを待った時間と、受け渡しの遅れを集計する */
export function equipmentStats(timeline: Timeline, map: MapInfo, config: TransferSpec): EquipmentStat[] {
  return map.loadPorts.map(({ id, pointId, transferHeightMm }) => {
    const requests = timeline.requests.filter((r) => r.loadPortId === id);
    const transfers = timeline.transfers.filter((t) => t.pointId === pointId);
    return {
      equipmentId: id,
      pointId,
      receiveWaitSec: waitSec(requests.filter((r) => r.type === "receiveReady"), timeline.endSec),
      unloadWaitSec: waitSec(requests.filter((r) => r.type === "unloadReady"), timeline.endSec),
      transferCount: transfers.length,
      avgTransferDelaySec: averageDelaySec(transfers, standardTransferSec(transferHeightMm, config)),
    };
  });
}

/** 知らせてから受け渡しが始まるまでの合計。始まっていなければ、ログの終わりまで待ったとみなす */
function waitSec(requests: TransferRequest[], endSec: number): number {
  return sum(requests.map((r) => (r.answeredBy?.startSec ?? endSec) - r.timeSec));
}

/** 標準の受け渡し時間からの遅れの平均。実績がなければnull */
function averageDelaySec(transfers: Transfer[], standardSec: number): number | null {
  if (transfers.length === 0) return null;
  return sum(transfers.map((t) => t.endSec - t.startSec - standardSec)) / transfers.length;
}
