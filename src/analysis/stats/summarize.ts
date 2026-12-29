import type { AgvStat, Summary, Transport } from "../../types/analysis";
import type { Timeline } from "../../types/timeline";
import { sum } from "../../lib/collections";

/** 全体の成績を、AGVごとの集計と搬送の一覧からまとめる */
export function summarize(timeline: Timeline, agvs: AgvStat[], transports: Transport[]): Summary {
  const transportSecs = transports.map((t) => t.droppedOffSec - t.pickedUpSec);
  const emptyMm = sum(agvs.map((a) => a.emptyDistanceMm));
  const loadedMm = sum(agvs.map((a) => a.loadedDistanceMm));
  const congestedSec = sum(agvs.map((a) => a.secByActivity.congested));
  return {
    transportCount: transports.length,
    openRequestCount: timeline.requests.filter((r) => !r.answeredBy).length,
    avgTransportSec: transports.length > 0 ? sum(transportSecs) / transports.length : null,
    maxTransportSec: transports.length > 0 ? Math.max(...transportSecs) : null,
    emptyRunRatio: ratio(emptyMm, emptyMm + loadedMm),
    congestedSec,
    congestedRatio: ratio(congestedSec, timeline.endSec * agvs.length),
  };
}

/** 割合。全体が0ならnull */
const ratio = (part: number, whole: number) => (whole > 0 ? part / whole : null);
