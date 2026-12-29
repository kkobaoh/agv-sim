import type { Transfer, TransferRequest } from "../../types/timeline";
import type { EquipmentEventType, EquipmentLog } from "../../types/log";
import type { LoadPort, PointId } from "../../types/map";

/** どのロードポートのことかを決めた、装置の知らせ */
export interface PortEvent {
  loadPort: LoadPort;
  type: EquipmentEventType;
  timeSec: number;
}

/** 装置へワークを入れる側の知らせ。ほかは、取り出す側の知らせ */
const LOAD_EVENTS: EquipmentEventType[] = ["receiveReady", "workReceived"];

/** 装置の知らせに、ロードポートを結び付ける。向きの合うロードポートのない知らせは捨てる */
export function toPortEvents(equipmentLogs: EquipmentLog[], loadPorts: LoadPort[]): PortEvent[] {
  return equipmentLogs.flatMap(({ equipmentId, type, timeSec }) => {
    const loadPort = findLoadPort(loadPorts, equipmentId, type);
    return loadPort ? [{ loadPort, type, timeSec }] : [];
  });
}

/**
 * 装置の知らせが、どのロードポートのことかを決める。ログには装置のIDしかないので、向きで選ぶ。
 * 入れる側の知らせはロード（か両方）のポート、取り出す側の知らせはアンロード（か両方）のポート。
 * 同じ向きのポートが複数ある装置では、先に書いたポートになる
 */
function findLoadPort(loadPorts: LoadPort[], equipmentId: string, type: EquipmentEventType): LoadPort | undefined {
  const wanted = LOAD_EVENTS.includes(type) ? "load" : "unload";
  return loadPorts.find((p) => p.equipmentId === equipmentId && (p.type === wanted || p.type === "both"));
}

/**
 * AGVが受け渡し中だった間に、そのポイントのロードポートが知らせた完了（渡した・受け取った）を探す。
 * 始まりと同じ時刻の知らせは、1つ前の受け渡しのものなので含めない
 */
export function findHandover(
  portEvents: PortEvent[], pointId: PointId, startSec: number, endSec: number,
): PortEvent | undefined {
  return portEvents
    .filter((e) => e.type === "workReceived" || e.type === "workHandedOver")
    .filter((e) => e.loadPort.pointId === pointId && e.timeSec > startSec && e.timeSec <= endSec)
    .at(-1);
}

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
