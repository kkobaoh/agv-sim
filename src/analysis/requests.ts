import type { Transfer, TransferRequest } from "../types/analysis";
import type { LoadPort } from "../types/map";
import type { PortEvent } from "./portEvents";

/** 装置がAGVを呼んだ知らせごとに、そのあと、そのロードポートで最初に始まった受け渡しを探す。ロードポートの順に並べる */
export function findRequests(loadPorts: LoadPort[], portEvents: PortEvent[], transfers: Transfer[]): TransferRequest[] {
  return loadPorts.flatMap((loadPort) => {
    const ownEvents = portEvents.filter((e) => e.loadPort === loadPort);
    const ownTransfers = transfers.filter((t) => t.pointId === loadPort.pointId).sort((a, b) => a.startSec - b.startSec);
    return ownEvents.flatMap(({ type, timeSec }) => {
      if (type !== "receiveReady" && type !== "unloadReady") return [];
      const answeredBy = ownTransfers.find((t) => t.startSec >= timeSec) ?? null;
      return [{ equipmentId: loadPort.equipmentId, loadPortId: loadPort.id, type, timeSec, answeredBy }];
    });
  });
}
