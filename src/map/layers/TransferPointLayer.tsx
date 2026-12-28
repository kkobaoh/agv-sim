import type { Tile } from "../tiles";

/** 受け渡しの穴 */
export function TransferPointLayer({ tiles }: { tiles: Tile[] }) {
  return (
    <g pointerEvents="none" className="fill-hole stroke-panel-line" strokeWidth={2.8}>
      {tiles.map(({ id, center }) => <rect key={id} x={center.x - 18} y={center.y - 18} width={36} height={36} />)}
    </g>
  );
}
