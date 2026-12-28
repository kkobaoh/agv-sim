/** 黒いパネルの上で使う1色の濃淡。暗い = 0に近い、明るい = 大きい */
export const HEAT_COLORS = ["#4a1c08", "#6e2a0b", "#963a0f", "#bf4c14", "#e5621f", "#f98a4b", "#ffb785"];
/** 値なし。白いラインだけが見える */
export const NO_DATA_COLOR = "transparent";

/** 値を、最大値に対する割合で色にする。0なら色を付けない */
export function heatColor(value: number, max: number): string {
  if (value <= 0 || max <= 0) return NO_DATA_COLOR;
  const i = Math.min(HEAT_COLORS.length - 1, Math.floor((value / max) * HEAT_COLORS.length));
  return HEAT_COLORS[i]!;
}
