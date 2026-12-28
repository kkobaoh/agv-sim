import type { DrawPoint } from "../geometry";

/** 受け渡しの穴 */
export function TransferPointLayer({ points }: { points: (DrawPoint & { id: string })[] }) {
  return (
    <g pointerEvents="none" className="fill-hole stroke-panel-line" strokeWidth={2.8}>
      {points.map((p) => <rect key={p.id} x={p.x - 18} y={p.y - 18} width={36} height={36} />)}
    </g>
  );
}
