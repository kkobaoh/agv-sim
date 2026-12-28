import { textWidth, type DrawPoint } from "../geometry";

export interface StuckPoint extends DrawPoint {
  key: string;
  color: string;
  label: string;
  value: string;
  /** 印の中に書く名前。AGVのID、複数なら台数 */
  name: string;
}

interface Props {
  points: StuckPoint[];
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
}

const RADIUS = 28;
const TAG_FONT = 13;

/** AGVが止まったままのポイント。FlowHubのAGVの印に、通路と同じ濃淡の輪と時間の札を付ける */
export function StuckPointLayer({ points, selectedKey, onSelect }: Props) {
  return (
    <g>
      {points.map(({ key, x, y, color, label, value, name }) => {
        const tagWidth = textWidth(value, TAG_FONT) + 8;
        return (
          <g
            key={key} transform={`translate(${x} ${y})`} textAnchor="middle"
            onMouseEnter={() => onSelect(key)} onMouseLeave={() => onSelect(null)} onClick={() => onSelect(key)}
          >
            {key === selectedKey && <circle r={RADIUS + 12} className="fill-none stroke-selection" strokeWidth={5} />}
            <circle r={RADIUS + 5} fill={color} />
            <circle r={RADIUS - 2} className="fill-agv-body stroke-panel-line" strokeWidth={3} />
            <text
              dominantBaseline="central" fontSize={Math.min(17, (17 * 36) / textWidth(name, 17))}
              className="fill-panel-line font-number font-bold"
            >
              {name}
            </text>
            {/* 下のパネルのIDを隠さないよう、右に寄せる */}
            <rect
              x={-10} y={RADIUS + 3} width={tagWidth} height={TAG_FONT + 8} rx={3}
              className="fill-graphite stroke-paper" strokeWidth={1}
            />
            <text x={tagWidth / 2 - 10} y={RADIUS + 7 + TAG_FONT / 2} dominantBaseline="central" fontSize={TAG_FONT} className="fill-white font-map font-bold">
              {value}
            </text>
            <circle r={RADIUS + 5} fill="transparent"><title>{label}</title></circle>
          </g>
        );
      })}
    </g>
  );
}
