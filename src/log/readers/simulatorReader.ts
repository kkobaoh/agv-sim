import type { AgvStatus, EquipmentEventType } from "../../types/log";
import type { PointId } from "../../types/map";
import { readTimeAtLineStart, type LogReader } from "../logReader";

const AGV_STATUSES: AgvStatus[] = ["moving", "stopped", "charging", "transferring"];
const EQUIPMENT_EVENT_TYPES: EquipmentEventType[] = ["receiveReady", "unloadReady", "workReceived", "workHandedOver"];

/** 文字をポイントの番号にする。整数でなければ null */
const toPointId = (value: string): PointId | null => (/^\d+$/.test(value) ? Number(value) : null);

/**
 * シミュレータの .log の読み取り役。書式は仮のもの（docs/api.md）。
 * 1行に1件で、「日時 種類 ID 値」を空白で区切る。formatLogFile.ts がこの逆
 */
export const simulatorReader: LogReader = {
  name: "シミュレータ",
  readTime: readTimeAtLineStart,
  unknownLines: "warn",
  rules: [
    {
      pattern: /^MOVE\s+(\S+)\s+(\S+)$/,
      toEntry: ([, agvId, value], timeSec) => {
        const pointId = toPointId(value!);
        return pointId === null ? null : { kind: "move", timeSec, agvId: agvId!, pointId };
      },
    },
    {
      pattern: /^ROTATE\s+(\S+)$/,
      toEntry: ([, agvId], timeSec) => ({ kind: "rotate", timeSec, agvId: agvId! }),
    },
    {
      // 「-」は目的地なし
      pattern: /^GOAL\s+(\S+)\s+(\S+)$/,
      toEntry: ([, agvId, value], timeSec) => {
        const goalPointId = toPointId(value!);
        if (goalPointId === null && value !== "-") return null;
        return { kind: "goal", timeSec, agvId: agvId!, goalPointId };
      },
    },
    {
      pattern: /^STATUS\s+(\S+)\s+(\S+)$/,
      toEntry: ([, agvId, value], timeSec) => {
        const status = AGV_STATUSES.find((s) => s === value);
        return status ? { kind: "status", timeSec, agvId: agvId!, status } : null;
      },
    },
    {
      pattern: /^EQUIPMENT\s+(\S+)\s+(\S+)$/,
      toEntry: ([, equipmentId, value], timeSec) => {
        const type = EQUIPMENT_EVENT_TYPES.find((t) => t === value);
        return type ? { kind: "equipment", timeSec, equipmentId: equipmentId!, type } : null;
      },
    },
  ],
};
