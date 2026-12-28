import type { DrawEdge } from "../geometry";

/** パネルに引かれた白いライン。ヒートマップの色の上に重ねる */
export function LineLayer({ lines }: { lines: DrawEdge[] }) {
  return (
    <g className="stroke-panel-line" strokeWidth={8} pointerEvents="none">
      {lines.map(({ key, ...line }) => <line key={key} {...line} />)}
    </g>
  );
}
