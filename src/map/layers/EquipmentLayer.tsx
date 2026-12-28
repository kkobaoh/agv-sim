import { textWidth, type equipmentBody } from "../geometry";

const FONT = 15;
const CHIP_HEIGHT = 23;
const CHIP_INSET = 6;

/** パネルの下にある装置。パネルに重ねて、点線の枠と名前の札で示す */
export function EquipmentLayer({ bodies }: { bodies: (ReturnType<typeof equipmentBody> & { id: string })[] }) {
  return (
    <g pointerEvents="none">
      {bodies.map(({ id, labelSide, labelRight, ...rect }) => {
        const chipWidth = textWidth(id, FONT) + 8;
        const chipX = labelRight ? rect.x + rect.width - CHIP_INSET - chipWidth : rect.x + CHIP_INSET;
        const chipY = labelSide === "top" ? rect.y + CHIP_INSET : rect.y + rect.height - CHIP_INSET - CHIP_HEIGHT;
        return (
          <g key={id}>
            {/* 濃い線の上に明るい点線を重ね、床とパネルのどちらの上でも見えるようにする */}
            <rect {...rect} rx={4} className="fill-none stroke-graphite" strokeWidth={5} />
            <rect {...rect} rx={4} className="fill-paper/5 stroke-paper" strokeWidth={3} strokeDasharray="8 5" />
            <rect x={chipX} y={chipY} width={chipWidth} height={CHIP_HEIGHT} rx={3} className="fill-paper" />
            <text
              x={chipX + chipWidth / 2} y={chipY + CHIP_HEIGHT / 2} textAnchor="middle" dominantBaseline="central"
              fontSize={FONT} className="fill-graphite font-number font-bold"
            >
              {id}
            </text>
          </g>
        );
      })}
    </g>
  );
}
