/** 秒を「1時間5分」「3分20秒」「45秒」のように書く */
export function formatSec(sec: number): string {
  const s = Math.round(sec);
  if (s < 60) return `${s}秒`;
  if (s < 3600) return `${Math.floor(s / 60)}分${s % 60}秒`;
  return `${Math.floor(s / 3600)}時間${Math.floor((s % 3600) / 60)}分`;
}

/** 0〜1の割合を、小数1桁の％で書く */
export const formatPercent = (ratio: number) => `${(ratio * 100).toFixed(1)}%`;
