import type { DrawEdge } from "../geometry";

export interface HeatEdge extends DrawEdge {
  color: string;
  label: string;
}

interface Props {
  edges: HeatEdge[];
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
}

/** 通路を、値の大きさに応じた色で塗る */
export function EdgeHeatLayer({ edges, selectedKey, onSelect }: Props) {
  return (
    <g strokeLinecap="butt">
      {edges.map(({ key, color, label, ...line }) => (
        <g
          key={key}
          onMouseEnter={() => onSelect(key)}
          onMouseLeave={() => onSelect(null)}
          onClick={() => onSelect(key)}
        >
          {key === selectedKey && <line {...line} className="stroke-selection" strokeWidth={34} />}
          <line {...line} stroke={color} strokeWidth={26} />
          {/* 線より広い当たり判定 */}
          <line {...line} stroke="transparent" strokeWidth={44}>
            <title>{label}</title>
          </line>
        </g>
      ))}
    </g>
  );
}
