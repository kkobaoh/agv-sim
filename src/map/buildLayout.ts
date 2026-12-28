import type { Edge, MapInfo, PointId } from "../types/map";

/** ポイントの位置（mm）。表示専用で、解析には使わない */
export type PointLayout = Map<PointId, { x: number; y: number }>;

/** 隣り合う2点。toは、fromから右へdx、下へdyの位置にある */
interface Link { from: PointId; to: PointId; dx: number; dy: number }

/** 一周したときの位置のずれを、ここまでは測定誤差とみなす */
const TOLERANCE_MM = 100;

/** エッジの角度と距離から、各ポイントの位置を決める。矛盾は problems に入れる */
export function buildLayout(map: MapInfo): { layout: PointLayout; problems: string[] } {
  const links = map.edges.map(toLink);
  const layout = placePoints(links);
  const problems = [
    ...findUnknownPoints(map),
    ...findMismatches(links, layout),
    ...findUnplacedPoints(map, layout),
  ];
  return { layout, problems };
}

/** 角度と距離を、AからBまでの横と縦の差に直す。角度はBから見たAの向きなので、AからBへは逆になる */
function toLink({ pointA, pointB, angleDeg, distanceMm }: Edge): Link {
  const radian = (angleDeg * Math.PI) / 180;
  return {
    from: pointA,
    to: pointB,
    dx: Math.round(-distanceMm * Math.sin(radian)),
    dy: Math.round(distanceMm * Math.cos(radian)),
  };
}

/** エッジにあるのに、ポイントの一覧にない番号 */
function findUnknownPoints({ points, edges }: MapInfo): string[] {
  const known = new Set(points.map((p) => p.id));
  const used = new Set(edges.flatMap((e) => [e.pointA, e.pointB]));
  return [...used].filter((id) => !known.has(id)).map((id) => `${id}：ポイントの一覧にありません`);
}

/** 決まった位置の差が、角度と距離に合わない2点 */
function findMismatches(links: Link[], layout: PointLayout): string[] {
  return links
    .filter((link) => gapMm(link, layout) > TOLERANCE_MM)
    .map(({ from, to }) => `${from}–${to}：一周したときに位置が合いません（角度か距離の間違い）`);
}

/** fromから見て決まるはずのtoの位置と、実際に決まった位置のずれ */
function gapMm({ from, to, dx, dy }: Link, layout: PointLayout): number {
  const start = layout.get(from);
  const end = layout.get(to);
  return start && end ? Math.hypot(start.x + dx - end.x, start.y + dy - end.y) : 0;
}

/** どのエッジからもたどれず、位置が決まらないポイント。まとめて1件にする */
function findUnplacedPoints(map: MapInfo, layout: PointLayout): string[] {
  const unplaced = map.points.map((p) => p.id).filter((id) => !layout.has(id));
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
