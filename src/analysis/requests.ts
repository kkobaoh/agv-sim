import type { AgvSegment, TransferRequest } from "../types/analysis";
import type { EquipmentLog } from "../types/log";
import type { LoadPort } from "../types/map";
import { findLoadPort } from "./findLoadPort";

/** 装置がAGVを呼んだ知らせごとに、そのあと、そのロードポートで最初に始まった受け渡しを探す */
export function findRequests(
  loadPorts: LoadPort[], equipmentLogs: EquipmentLog[], segments: AgvSegment[],
): TransferRequest[] {
  return loadPorts.flatMap((loadPort) => {
    const ownLogs = equipmentLogs.filter((log) => findLoadPort(loadPorts, log.equipmentId, log.type) === loadPort);
    return requestsOf(loadPort, ownLogs, segments);
  });
}

/** ロードポート1つ分の知らせと、それに応えた受け渡し */
function requestsOf(loadPort: LoadPort, ownLogs: EquipmentLog[], segments: AgvSegment[]): TransferRequest[] {
  // 実行中の受け渡しも「始まった」と数えるため、終わった受け渡しではなく区間から探す
  const transfers = segments
    .filter((s) => s.activity === "transferring" && s.fromPointId === loadPort.pointId)
    .sort((a, b) => a.startSec - b.startSec);
  return ownLogs.flatMap(({ equipmentId, type, timeSec }) => {
    if (type !== "receiveReady" && type !== "unloadReady") return [];
    const answeredBy = transfers.find((t) => t.startSec >= timeSec) ?? null;
    return [{ equipmentId, loadPortId: loadPort.id, type, timeSec, answeredBy }];
  });
}
