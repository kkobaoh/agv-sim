import type { DrawPoint } from "../geometry";

/** 受け渡しをする交点の印 */
export function TransferPointLayer({ points }: { points: (DrawPoint & { id: string })[] }) {
  return (
    <g pointerEvents="none" fill="#38bdf8" stroke="#18181b" strokeWidth={3}>
      {points.map((p) => <rect key={p.id} x={p.x - 9} y={p.y - 9} width={18} height={18} rx={3} />)}
    </g>
  );
}
