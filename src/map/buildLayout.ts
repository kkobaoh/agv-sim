import { edgeKey, toDistanceMap } from "../analysis/edgeStats";
import type { LayoutFile, MapInfo } from "../types/map";

/** ポイントの位置（mm）。表示専用で、解析には使わない */
export type PointLayout = Map<string, { x: number; y: number }>;

/** ラインの上で隣り合う2点 */
interface Pair { from: string; to: string; direction: "right" | "down" }

/** 距離のわかった2点。toは、fromから右へdx、下へdyの位置にある */
interface Link { from: string; to: string; dx: number; dy: number }

/** 一周したときの位置のずれを、ここまでは測定誤差とみなす */
const TOLERANCE_MM = 100;

/** ラインの向きとAPIの距離から、各ポイントの位置を決める。矛盾は problems に入れる */
export function buildLayout(file: LayoutFile, map: MapInfo): { layout: PointLayout; problems: string[] } {
  const distances = toDistanceMap(map.pointDistances);
  const pairs = file.lines.flatMap(toPairs);
  const links = pairs.flatMap((pair) => toLink(pair, distances));
  const layout = placePoints(links);
  const problems = [
    ...findUnknownPairs(pairs, distances),
    ...findUnwrittenPassages(map, links),
    ...findMismatches(links, layout),
    ...findUnplacedPoints(map, layout),
  ];
  return { layout, problems: [...new Set(problems)] };
}

/** ラインを、隣り合う2点ずつに分ける */
function toPairs({ direction, points }: LayoutFile["lines"][number]): Pair[] {
  return points.slice(1).map((to, i) => ({ from: points[i]!, to, direction }));
}

/** 向きと距離から、2点の位置の差を出す。距離がわからなければ空 */
function toLink({ from, to, direction }: Pair, distances: Map<string, number>): Link[] {
  const distance = distances.get(edgeKey(from, to));
  if (distance === undefined) return [];
  return [direction === "right" ? { from, to, dx: distance, dy: 0 } : { from, to, dx: 0, dy: distance }];
}

/** layout.json にあって、APIに距離がない2点 */
function findUnknownPairs(pairs: Pair[], distances: Map<string, number>): string[] {
  return pairs
    .filter(({ from, to }) => !distances.has(edgeKey(from, to)))
    .map(({ from, to }) => `${from}–${to}：APIに距離がありません`);
}

/** APIにあって、layout.json に書かれていない通路 */
function findUnwrittenPassages(map: MapInfo, links: Link[]): string[] {
  const written = new Set(links.map((l) => edgeKey(l.from, l.to)));
  return map.pointDistances
    .filter(({ from, to }) => !written.has(edgeKey(from, to)))
    .map(({ from, to }) => `${from}–${to}：layout.json にありません`);
}

/** 決まった位置の差が、向きと距離に合わない2点 */
function findMismatches(links: Link[], layout: PointLayout): string[] {
  return links
    .filter((link) => gapMm(link, layout) > TOLERANCE_MM)
    .map(({ from, to }) => `${from}–${to}：一周したときに位置が合いません（向きか距離の間違い）`);
}

/** fromから見て決まるはずのtoの位置と、実際に決まった位置のずれ */
function gapMm({ from, to, dx, dy }: Link, layout: PointLayout): number {
  const start = layout.get(from);
  const end = layout.get(to);
  return start && end ? Math.hypot(start.x + dx - end.x, start.y + dy - end.y) : 0;
}

/** どのラインからもたどれず、位置が決まらないポイント。まとめて1件にする */
function findUnplacedPoints(map: MapInfo, layout: PointLayout): string[] {
  const unplaced = map.pointIds.filter((id) => !layout.has(id));
  return unplaced.length > 0 ? [`位置が決まらないポイント：${unplaced.join("、")}`] : [];
}

/** 最初のポイントを原点にして、つながりを近い順にたどる */
function placePoints(links: Link[]): PointLayout {
  const layout: PointLayout = new Map();
  if (links[0]) layout.set(links[0].from, { x: 0, y: 0 });
  // Mapは、たどっている途中に足したポイントも、続けてたどる
  for (const [id, { x, y }] of layout) {
    for (const { from, to, dx, dy } of links) {
      if (from === id && !layout.has(to)) layout.set(to, { x: x + dx, y: y + dy });
      if (to === id && !layout.has(from)) layout.set(from, { x: x - dx, y: y - dy });
    }
  }
  return layout;
}
