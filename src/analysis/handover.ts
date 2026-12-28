import type { EquipmentEvent } from "../types/log";
import type { LoadPort, PointId } from "../types/map";

/** 装置が知らせた、ワークの受け渡しの完了 */
export interface Handover {
  pointId: PointId;
  timeSec: number;
  /** このあと、AGVがワークを持っているか */
  agvLoaded: boolean;
}

/** 装置のイベントから、受け渡しの完了だけを取り出し、ロードポートのあるポイントを付ける */
export function toHandovers(events: EquipmentEvent[], loadPorts: LoadPort[]): Handover[] {
  const pointOf = new Map(loadPorts.map((p) => [p.id, p.pointId]));
  return events.flatMap(({ equipmentId, timeSec, type }) => {
    const pointId = pointOf.get(equipmentId);
    if (pointId === undefined) return [];
    if (type !== "workReceived" && type !== "workHandedOver") return [];
    return [{ pointId, timeSec, agvLoaded: type === "workHandedOver" }];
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
