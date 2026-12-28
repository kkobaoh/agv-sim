import type { Tile } from "../tiles";

/** 受け渡しの穴。受け渡しパネルは四角、特殊消耗品の受け渡しパネルは丸 */
export function TransferPointLayer({ tiles }: { tiles: Tile[] }) {
  return (
    <g pointerEvents="none" className="fill-hole stroke-panel-line" strokeWidth={2.8}>
      {tiles.map(({ id, center, panelType }) => {
        if (panelType === "transfer") return <rect key={id} x={center.x - 18} y={center.y - 18} width={36} height={36} />;
        if (panelType === "specialTransfer") return <circle key={id} cx={center.x} cy={center.y} r={18} />;
        return null;
      })}
    </g>
  );
}
