import type { Timeline } from "../types/analysis";
import type { MapInfo } from "../types/map";
import { edgeKey } from "./edgeStats";

/** タイムラインの中の、ログの抜けや矛盾を疑うところを、警告の文にする */
export function findWarnings(timeline: Timeline, map: MapInfo): string[] {
  return [
    ...failedTransferWarnings(timeline),
    ...nonAdjacentPassWarnings(timeline, map),
    ...loadMismatchWarnings(timeline),
  ];
}

/** 装置の知らせのないまま終わった受け渡し */
function failedTransferWarnings({ transfers }: Timeline): string[] {
  const failed = transfers.filter((t) => t.result === "failed");
  return failed.map(({ agvId, pointId, endSec }) =>
    `${agvId}: ${pointId} の受け渡しで、装置からワークを渡した・受け取った知らせがありません（${Math.round(endSec)}秒）`);
}

/** 通路のない2点の間の移動。途中の移動ログが抜けると起きる */
function nonAdjacentPassWarnings({ passes }: Timeline, map: MapInfo): string[] {
  const edgeKeys = new Set(map.edges.map((e) => edgeKey(e.pointA, e.pointB)));
  return passes
    .filter((p) => !edgeKeys.has(edgeKey(p.from, p.to)))
    .map((p) => `${p.agvId}: ${p.from}→${p.to} は隣り合っていません（${Math.round(p.arriveSec)}秒、移動ログの抜けの可能性）`);
}

/** 投入できるロードポートには荷を持って、取り出せるロードポートには空で来るはず。違っていれば警告する */
function loadMismatchWarnings({ requests }: Timeline): string[] {
  return requests.flatMap(({ loadPortId, type, answeredBy }) => {
    if (!answeredBy || answeredBy.loadedBefore === (type === "receiveReady")) return [];
    return [
      `${answeredBy.agvId}: ${loadPortId} の受け渡しでワークの有無が装置イベントと矛盾しています（${Math.round(answeredBy.startSec)}秒）`,
    ];
  });
}
