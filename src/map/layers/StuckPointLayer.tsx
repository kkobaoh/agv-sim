import type { DrawPoint } from "../geometry";

export interface StuckPoint extends DrawPoint {
  key: string;
  color: string;
  label: string;
  value: string;
}

interface Props {
  points: StuckPoint[];
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
}

/** AGVが止まったままのポイント。通路の色と同じ濃淡の丸と、時間で示す */
export function StuckPointLayer({ points, selectedKey, onSelect }: Props) {
  return (
    <g>
      {points.map(({ key, x, y, color, label, value }) => (
        <g key={key} onMouseEnter={() => onSelect(key)} onMouseLeave={() => onSelect(null)} onClick={() => onSelect(key)}>
          <circle cx={x} cy={y} r={17} fill={color} stroke={key === selectedKey ? "#38bdf8" : "#fff"} strokeWidth={4} />
          <rect x={x - 5} y={y - 5} width={10} height={10} fill="#fff" stroke="#18181b" strokeWidth={2} />
          <text
            x={x + 23} y={y + 34} fontSize={14} fontWeight={700}
            fill="#0f172a" stroke="#f8fafc" strokeWidth={4} paintOrder="stroke"
          >
            {value}
          </text>
          <circle cx={x} cy={y} r={24} fill="transparent"><title>{label}</title></circle>
        </g>
      ))}
    </g>
  );
}
