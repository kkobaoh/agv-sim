import type { AgvSegment, EquipmentStat, Timeline, Transfer } from "../types/analysis";
import type { EquipmentEvent } from "../types/log";
import type { LoadPort } from "../types/map";

export interface TransferSpec {
  hoistSpeedMmPerSec: number;
  transferFixedSec: number;
}

/** 標準の受け渡し時間 = 高さの往復 + 固定時間 */
export function standardTransferSec(heightMm: number, spec: TransferSpec): number {
  return (heightMm * 2) / spec.hoistSpeedMmPerSec + spec.transferFixedSec;
}

/** 装置がAGVを呼んだ知らせと、それに応えて始まった受け渡し */
interface TransferRequest {
  loadPort: LoadPort;
  type: "receiveReady" | "unloadReady";
  timeSec: number;
  /** まだ始まっていなければ undefined */
  transfer: AgvSegment | undefined;
}

/** 装置ごとの待ち時間と受け渡しの遅れを集計する。openRequests は、まだAGVが来ていない知らせの数 */
export function equipmentStats(
  timeline: Timeline, events: EquipmentEvent[], loadPorts: LoadPort[], spec: TransferSpec,
): { equipments: EquipmentStat[]; openRequests: number; warnings: string[] } {
  const requests = loadPorts.flatMap((loadPort) => findRequests(loadPort, events, timeline));
  return {
    equipments: loadPorts.map((loadPort) => {
      const ownRequests = requests.filter((r) => r.loadPort === loadPort);
      const ownTransfers = timeline.transfers.filter((t) => t.pointId === loadPort.pointId);
      return {
        equipmentId: loadPort.id,
        pointId: loadPort.pointId,
        receiveWaitSec: totalWaitSec(ownRequests, "receiveReady", timeline.endSec),
        unloadWaitSec: totalWaitSec(ownRequests, "unloadReady", timeline.endSec),
        transferCount: ownTransfers.length,
        avgTransferDelaySec: averageDelaySec(ownTransfers, standardTransferSec(loadPort.transferHeightMm, spec)),
      };
    }),
    openRequests: requests.filter((r) => !r.transfer).length,
    warnings: requests.flatMap(loadMismatchWarning),
  };
}

/** 装置の知らせごとに、そのあと最初に始まった受け渡しを探す */
function findRequests(loadPort: LoadPort, events: EquipmentEvent[], timeline: Timeline): TransferRequest[] {
  // 実行中の受け渡しも「開始済み」として扱うため、区間から開始時刻を取る
  const transfers = timeline.segments
    .filter((s) => s.activity === "transferring" && s.fromPointId === loadPort.pointId)
    .sort((a, b) => a.startSec - b.startSec);
  return events.flatMap(({ equipmentId, type, timeSec }) => {
    if (equipmentId !== loadPort.id) return [];
    if (type !== "receiveReady" && type !== "unloadReady") return [];
    return [{ loadPort, type, timeSec, transfer: transfers.find((t) => t.startSec >= timeSec) }];
  });
}

/** 知らせてから受け渡しが始まるまでの合計。始まっていなければ、ログの終わりまで待ったとみなす */
function totalWaitSec(requests: TransferRequest[], type: TransferRequest["type"], endSec: number): number {
  return requests
    .filter((r) => r.type === type)
    .reduce((sum, r) => sum + (r.transfer?.startSec ?? endSec) - r.timeSec, 0);
}

/** 標準の受け渡し時間からの遅れの平均。実績がなければnull */
function averageDelaySec(transfers: Transfer[], standardSec: number): number | null {
  if (transfers.length === 0) return null;
  const totalDelaySec = transfers.reduce((sum, t) => sum + (t.endSec - t.startSec - standardSec), 0);
  return totalDelaySec / transfers.length;
}

/** 投入できる装置には荷を持って、取り出せる装置には空で来るはず。違っていれば警告する */
function loadMismatchWarning({ loadPort, type, transfer }: TransferRequest): string[] {
  if (!transfer || transfer.loaded === (type === "receiveReady")) return [];
  return [
    `${transfer.agvId}: ${loadPort.id} の受け渡しでワークの有無が装置イベントと矛盾しています（${Math.round(transfer.startSec)}秒）`,
  ];
}
