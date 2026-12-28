import type { Tile } from "../geometry";

/** パネルの左上に書くポイントのID。装置のあるパネルでは、装置の枠を避けて内側に書く */
export function LabelLayer({ tiles, equipmentAt }: { tiles: Tile[]; equipmentAt: Map<string, string> }) {
  return (
    <g pointerEvents="none" className="fill-panel-line font-number font-semibold" fontSize={17}>
      {tiles.map((t) => {
        const inset = equipmentAt.has(t.id) ? 11 : 7;
        return <text key={t.id} x={t.x + inset} y={t.y + inset + 13.6}>{t.id}</text>;
      })}
    </g>
  );
}
