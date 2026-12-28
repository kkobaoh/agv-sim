export function formatSec(sec: number): string {
  const s = Math.round(sec);
  if (s < 60) return `${s}秒`;
  if (s < 3600) return `${Math.floor(s / 60)}分${s % 60}秒`;
  return `${Math.floor(s / 3600)}時間${Math.floor((s % 3600) / 60)}分`;
}
export const formatPercent = (ratio: number) => `${(ratio * 100).toFixed(1)}%`;
