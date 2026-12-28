import type { LoadPortBody } from "../loadPortBody";
import { textWidth } from "../geometry";

const FONT = 15;
const CHIP_HEIGHT = 23;
const CHIP_INSET = 6;

/** パネルの下にあるロードポート。パネルに重ねて、点線の枠と名前の札で示す */
export function LoadPortLayer({ bodies }: { bodies: LoadPortBody[] }) {
  return (
    <g pointerEvents="none">
      {bodies.map((body) => (
        <g key={body.id}>
          <Outline body={body} />
          <NameChip body={body} />
        </g>
      ))}
    </g>
  );
}

/** ロードポートの枠。濃い線の上に明るい点線を重ね、床とパネルのどちらの上でも見えるようにする */
function Outline({ body }: { body: LoadPortBody }) {
  const rect = { x: body.x, y: body.y, width: body.width, height: body.height, rx: 4 };
  return (
    <>
      <rect {...rect} className="fill-none stroke-graphite" strokeWidth={5} />
      <rect {...rect} className="fill-paper/5 stroke-paper" strokeWidth={3} strokeDasharray="8 5" />
    </>
  );
}

/** ロードポートの名前の札。枠の隅に置く */
function NameChip({ body }: { body: LoadPortBody }) {
  const width = textWidth(body.id, FONT) + 8;
  const x = body.labelRight ? body.x + body.width - CHIP_INSET - width : body.x + CHIP_INSET;
  const y = body.labelSide === "top" ? body.y + CHIP_INSET : body.y + body.height - CHIP_INSET - CHIP_HEIGHT;
  return (
    <>
      <rect x={x} y={y} width={width} height={CHIP_HEIGHT} rx={3} className="fill-paper" />
      <text
        x={x + width / 2} y={y + CHIP_HEIGHT / 2} textAnchor="middle" dominantBaseline="central"
        fontSize={FONT} className="fill-graphite font-number font-bold"
      >
        {body.id}
      </text>
    </>
  );
}
