import type { EquipmentEventType } from "../types/log";
import type { LoadPort } from "../types/map";

/** 装置へワークを入れる側の知らせ。ほかは、取り出す側の知らせ */
const LOAD_EVENTS: EquipmentEventType[] = ["receiveReady", "workReceived"];

/**
 * 装置の知らせが、どのロードポートのことかを決める。ログには装置のIDしかないので、向きで選ぶ。
 * 入れる側の知らせはロード（か両方）のポート、取り出す側の知らせはアンロード（か両方）のポート。
 * 同じ向きのポートが複数ある装置では、先に書いたポートになる
 */
export function findLoadPort(
  loadPorts: LoadPort[], equipmentId: string, eventType: EquipmentEventType,
): LoadPort | undefined {
  const wanted = LOAD_EVENTS.includes(eventType) ? "load" : "unload";
  return loadPorts.find((p) => p.equipmentId === equipmentId && (p.type === wanted || p.type === "both"));
}
