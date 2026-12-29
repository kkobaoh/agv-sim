import type { Transport } from "../../types/analysis";
import type { Transfer } from "../../types/timeline";

/** 同じAGVの「受け取り→受け渡し」を1回の搬送にまとめる */
export function toTransports(transfers: Transfer[]): Transport[] {
  const pickups = new Map<string, Transfer>();
  const transports: Transport[] = [];
  for (const t of [...transfers].sort((a, b) => a.startSec - b.startSec)) {
    const pickup = pickups.get(t.agvId);
    if (t.result === "pickup") {
      pickups.set(t.agvId, t);
    } else if (t.result === "dropoff" && pickup) {
      transports.push({
        agvId: t.agvId, from: pickup.pointId, to: t.pointId,
        pickedUpSec: pickup.startSec, droppedOffSec: t.endSec,
      });
      pickups.delete(t.agvId);
    }
  }
  return transports.sort((a, b) => a.droppedOffSec - b.droppedOffSec);
}

/** 完了件数を時間帯ごとに数える */
export function throughput(transports: Transport[], endSec: number, bucketSec: number): number[] {
  const buckets = new Array<number>(Math.max(1, Math.ceil(endSec / bucketSec))).fill(0);
  for (const t of transports) {
    const i = Math.min(buckets.length - 1, Math.floor(t.droppedOffSec / bucketSec));
    buckets[i] = buckets[i]! + 1;
  }
  return buckets;
}
