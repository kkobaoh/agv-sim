import { textWidth, type DrawPoint } from "../geometry";

/** AGVが止まったままのポイントの印 */
export interface StuckPoint extends DrawPoint {
  key: string;
  color: string;
  label: string;
  valueText: string;
  /** 印の中に書く名前 */
  agvName: string;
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
      {points.map(({ key, x, y, color, label, valueText, agvName }) => (
        <g
          key={key} transform={`translate(${x} ${y})`} textAnchor="middle"
          onMouseEnter={() => onSelect(key)} onMouseLeave={() => onSelect(null)} onClick={() => onSelect(key)}
        >
          {key === selectedKey && <circle r={RADIUS + 12} className="fill-none stroke-selection" strokeWidth={5} />}
          <circle r={RADIUS + 5} fill={color} />
          <circle r={RADIUS - 2} className="fill-agv-body stroke-panel-line" strokeWidth={3} />
          <text dominantBaseline="central" fontSize={nameFontSize(agvName)} className="fill-panel-line font-number font-bold">
            {agvName}
          </text>
          <TimeTag text={valueText} />
          <circle r={RADIUS + 5} fill="transparent"><title>{label}</title></circle>
        </g>
      ))}
    </g>
  );
}

/** 止まっていた時間の札。下のパネルのIDを隠さないよう、右に寄せる */
function TimeTag({ text }: { text: string }) {
  const width = textWidth(text, TAG_FONT) + 8;
  return (
    <>
      <rect
        x={-10} y={RADIUS + 3} width={width} height={TAG_FONT + 8} rx={3}
        className="fill-graphite stroke-paper" strokeWidth={1}
      />
      <text
        x={width / 2 - 10} y={RADIUS + 7 + TAG_FONT / 2} dominantBaseline="central"
        fontSize={TAG_FONT} className="fill-white font-map font-bold"
      >
        {text}
      </text>
    </>
  );
}

/** 名前が丸に収まる字の大きさ。長い名前ほど小さくする */
const nameFontSize = (name: string) => Math.min(17, (17 * 36) / textWidth(name, 17));
