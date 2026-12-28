import type { EquipmentLog } from "../types/log";
import type { LoadPort, PointId } from "../types/map";
import { findLoadPort } from "./findLoadPort";

/** 装置が知らせた、ワークの受け渡しの完了 */
export interface Handover {
  pointId: PointId;
  timeSec: number;
  /** このあと、AGVがワークを持っているか */
  agvLoaded: boolean;
}

/** 装置のイベントから、受け渡しの完了だけを取り出し、受け渡しに使ったロードポートのポイントを付ける */
export function toHandovers(events: EquipmentLog[], loadPorts: LoadPort[]): Handover[] {
  return events.flatMap(({ equipmentId, timeSec, type }) => {
    if (type !== "workReceived" && type !== "workHandedOver") return [];
    const loadPort = findLoadPort(loadPorts, equipmentId, type);
    if (!loadPort) return [];
    return [{ pointId: loadPort.pointId, timeSec, agvLoaded: type === "workHandedOver" }];
  });
}

/**
 * AGVが受け渡し中だった間に、そのポイントの装置が知らせた完了を探す。
 * 始まりと同じ時刻の知らせは、1つ前の受け渡しのものなので含めない
 */
export function findHandover(
  handovers: Handover[], pointId: PointId, startSec: number, endSec: number,
): Handover | undefined {
  return handovers
    .filter((h) => h.pointId === pointId && h.timeSec > startSec && h.timeSec <= endSec)
    .at(-1);
}
