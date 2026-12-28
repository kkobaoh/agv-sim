import type { DrawEdge } from "../geometry";

/** パネルに引かれた白いライン。ヒートマップの色の上に重ねる */
export function LineLayer({ lines }: { lines: DrawEdge[] }) {
  return (
    <g stroke="#fff" strokeWidth={5} strokeLinecap="square" pointerEvents="none">
      {lines.map(({ key, ...line }) => <line key={key} {...line} />)}
    </g>
  );
}
