import type { AgvSegment, TransferRequest } from "../types/analysis";
import type { EquipmentLog } from "../types/log";
import type { LoadPort } from "../types/map";

/** ロードポートがAGVを呼んだ知らせごとに、そのあと最初に始まった受け渡しを探す */
export function findRequests(
  loadPort: LoadPort, equipmentLogs: EquipmentLog[], segments: AgvSegment[],
): TransferRequest[] {
  // 実行中の受け渡しも「始まった」と数えるため、終わった受け渡しではなく区間から探す
  const transfers = segments
    .filter((s) => s.activity === "transferring" && s.fromPointId === loadPort.pointId)
    .sort((a, b) => a.startSec - b.startSec);
  return equipmentLogs.flatMap(({ equipmentId, type, timeSec }) => {
    if (equipmentId !== loadPort.id) return [];
    if (type !== "receiveReady" && type !== "unloadReady") return [];
    const answeredBy = transfers.find((t) => t.startSec >= timeSec) ?? null;
    return [{ loadPortId: loadPort.id, type, timeSec, answeredBy }];
  });
}
