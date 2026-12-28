import type { EquipmentStat, Timeline } from "../types/analysis";
import type { EquipmentEvent } from "../types/log";
import type { Equipment } from "../types/map";

export interface TransferSpec {
  hoistSpeedMmPerSec: number;
  transferFixedSec: number;
}

/** 標準の受け渡し時間 = 高さの往復 + 固定時間 */
export function standardTransferSec(heightMm: number, spec: TransferSpec): number {
  return (heightMm * 2) / spec.hoistSpeedMmPerSec + spec.transferFixedSec;
}

export function equipmentStats(
  timeline: Timeline, events: EquipmentEvent[], equipments: Equipment[], spec: TransferSpec,
): { equipments: EquipmentStat[]; openRequests: number; warnings: string[] } {
  const warnings: string[] = [];
  let openRequests = 0;

  const result = equipments.map((eq): EquipmentStat => {
    // 実行中の受け渡しも「開始済み」として扱うため、区間から開始時刻を取る
    const starts = timeline.segments
      .filter((s) => s.activity === "transferring" && s.fromPointId === eq.pointId)
      .sort((a, b) => a.startSec - b.startSec);
    const done = timeline.transfers.filter((t) => t.pointId === eq.pointId);

    const wait = { receiveReady: 0, unloadReady: 0 };
    for (const e of events) {
      if (e.equipmentId !== eq.id || (e.type !== "receiveReady" && e.type !== "unloadReady")) continue;
      const start = starts.find((s) => s.startSec >= e.timeSec);
      wait[e.type] += (start?.startSec ?? timeline.endSec) - e.timeSec;
      if (!start) {
        openRequests++;
        continue;
      }
      // 受け取り可能なら荷を持って来るはず、払い出し可能なら空で来るはず
      if (start.loaded !== (e.type === "receiveReady")) {
        warnings.push(
          `${start.agvId}: ${eq.id} の受け渡しでワークの有無が装置イベントと矛盾しています（${Math.round(start.startSec)}秒）`,
        );
      }
    }

    const standard = standardTransferSec(eq.transferHeightMm, spec);
    const delays = done.map((t) => t.endSec - t.startSec - standard);
    return {
      equipmentId: eq.id,
      pointId: eq.pointId,
      receiveWaitSec: wait.receiveReady,
      unloadWaitSec: wait.unloadReady,
      transferCount: done.length,
      avgTransferDelaySec: delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : null,
    };
  });
  return { equipments: result, openRequests, warnings };
}
