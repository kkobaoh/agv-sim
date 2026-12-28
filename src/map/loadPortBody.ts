import type { DrawRect } from "./geometry";
import type { Tile } from "./tiles";

/** ロードポートの枠と、その中で名前の札を置く位置 */
export interface LoadPortBody extends DrawRect {
  id: string;
  labelSide: "top" | "bottom";
  labelRight: boolean;
}

/** ロードポートの外形はAPIにないため、見やすさで決めた仮の値。枠はパネルより少し小さくし、1つの側だけ外へ延ばす */
const INSET = 5;
const EXTEND = { up: 40, down: 40, left: 75, right: 75 };

/** パネルの下にあるロードポートの枠。延ばした側に名前の札を置く */
export function loadPortBody(id: string, tile: Tile): LoadPortBody {
  const side = openSide(tile);
  const body = {
    id,
    x: tile.x + INSET,
    y: tile.y + INSET,
    width: tile.width - INSET * 2,
    height: tile.height - INSET * 2,
    labelSide: side === "down" ? "bottom" as const : "top" as const,
    labelRight: side === "right",
  };
  switch (side) {
    case "up":
      return { ...body, y: body.y - EXTEND.up, height: body.height + EXTEND.up };
    case "down":
      return { ...body, height: body.height + EXTEND.down };
    case "left":
      return { ...body, x: body.x - EXTEND.left, width: body.width + EXTEND.left };
    case "right":
      return { ...body, width: body.width + EXTEND.right };
  }
}

/** ほかのポイントがない側を選ぶ。なければ、通路のない側 */
function openSide({ neighbors }: Tile) {
  const sides = ["up", "down", "left", "right"] as const;
  return (
    sides.find((side) => !neighbors.some((n) => n.side === side)) ??
    sides.find((side) => !neighbors.some((n) => n.side === side && n.hasPassage)) ??
    "up"
  );
}
