import type { Tile } from "../geometry";

/** 床に張られた黒いパネル */
export function PanelLayer({ tiles }: { tiles: Tile[] }) {
  return (
    <g className="fill-panel stroke-panel-edge" strokeWidth={1.2}>
      {tiles.map(({ id, x, y, width, height }) => <rect key={id} x={x} y={y} width={width} height={height} />)}
    </g>
  );
}
