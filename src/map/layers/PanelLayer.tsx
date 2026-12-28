import type { DrawRect } from "../geometry";

/** 装置の上に、通路に沿って張られた黒いパネル */
export function PanelLayer({ panels }: { panels: DrawRect[] }) {
  return (
    <g>
      {/* 先に縁取りをまとめて描き、つながったパネルの間に線が出ないようにする */}
      {panels.map((p, i) => <rect key={`edge-${i}`} {...p} rx={3} stroke="#52525b" strokeWidth={5} />)}
      {panels.map((p, i) => <rect key={i} {...p} rx={3} fill="#18181b" />)}
    </g>
  );
}
