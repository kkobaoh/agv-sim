import type { SimulationConfig } from "../../types/simulation";

export interface ConfigField {
  key: keyof SimulationConfig;
  label: string;
  unit: string;
  min: number;
  max: number;
  integer?: boolean;
}

export const BASIC_FIELDS: ConfigField[] = [
  { key: "agvCount", label: "AGVの台数", unit: "台", min: 1, max: 8, integer: true },
  { key: "equipmentCount", label: "装置の台数", unit: "台", min: 1, max: 6, integer: true },
  { key: "durationMin", label: "シミュレーション時間", unit: "分", min: 5, max: 480, integer: true },
];
export const STANDARD_FIELDS: ConfigField[] = [
  { key: "agvSpeedMmPerSec", label: "AGVの走行速度", unit: "mm/秒", min: 100, max: 3000 },
  { key: "hoistSpeedMmPerSec", label: "昇降速度", unit: "mm/秒", min: 10, max: 2000 },
  { key: "transferFixedSec", label: "受け渡しの固定時間", unit: "秒", min: 0, max: 120 },
];

export const DEFAULT_CONFIG: SimulationConfig = {
  agvCount: 5, equipmentCount: 6, durationMin: 60,
  agvSpeedMmPerSec: 500, hoistSpeedMmPerSec: 200, transferFixedSec: 6,
};

export type ConfigInput = Record<keyof SimulationConfig, string>;
export type ConfigErrors = Partial<Record<keyof SimulationConfig, string>>;

/** 設定の数値を、入力欄の文字にする */
export const toInput = (config: SimulationConfig) =>
  Object.fromEntries(Object.entries(config).map(([k, v]) => [k, String(v)])) as ConfigInput;

/** 入力欄の文字を設定にする。誤りがあれば config はnull */
export function parseConfig(input: ConfigInput): { config: SimulationConfig | null; errors: ConfigErrors } {
  const errors: ConfigErrors = {};
  const config = { ...DEFAULT_CONFIG };
  for (const f of [...BASIC_FIELDS, ...STANDARD_FIELDS]) {
    const value = input[f.key].trim() === "" ? NaN : Number(input[f.key]);
    if (!(value >= f.min && value <= f.max)) errors[f.key] = `${f.min}〜${f.max}の範囲で入力してください`;
    else if (f.integer && !Number.isInteger(value)) errors[f.key] = "整数で入力してください";
    config[f.key] = value;
  }
  return { config: Object.keys(errors).length ? null : config, errors };
}
