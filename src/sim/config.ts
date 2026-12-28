export const DISPATCH_METHODS = {
  'fifo-nearest': { label: '先着順＋最寄りAGV', desc: '古い搬送要求から順に、一番近い空きAGVを割り当てる' },
  'fifo-longest-idle': { label: '先着順＋最長空きAGV', desc: '古い搬送要求から順に、一番長く空いているAGVを割り当てる' },
  'fifo-random': { label: '先着順＋ランダム', desc: '古い搬送要求から順に、空きAGVを無作為に割り当てる（比較の基準用）' },
  'nearest-pair': { label: '最短ペア優先', desc: '到着順を無視し、AGVと搬送要求の距離が最短の組から割り当てる' },
  hungarian: { label: '総距離最小（ハンガリアン法）', desc: '空きAGV台数ぶんの古い要求に対し、合計距離が最小になる組合せを選ぶ' },
  'congestion-aware': { label: '混雑考慮', desc: '距離に加え、積込地点周辺のAGV台数をペナルティとして評価する' },
} as const
export type DispatchMethod = keyof typeof DISPATCH_METHODS

export const ROUTINGS = {
  shortest: { label: '最短経路', desc: '常に最短距離で走る' },
  avoid: { label: '混雑回避', desc: '直近で渋滞したセルを避けて遠回りする' },
} as const
export type Routing = keyof typeof ROUTINGS

export interface SimConfig {
  // レイアウト
  aisles: number
  blocks: number
  blockLength: number
  stations: number
  oneWay: boolean
  // AGV
  agvCount: number
  speed: number // m/s
  cellSize: number // m
  serviceSec: number
  // 搬送要求
  tasksPerHour: number
  inboundRatio: number // %
  skew: number // %
  // 制御
  dispatch: DispatchMethod
  congestionWeight: number
  routing: Routing
  // 実行
  durationMin: number
  seed: number
}

export const DEFAULT_CONFIG: SimConfig = {
  aisles: 8,
  blocks: 2,
  blockLength: 8,
  stations: 4,
  oneWay: false,
  agvCount: 16,
  speed: 1,
  cellSize: 1,
  serviceSec: 12,
  tasksPerHour: 500,
  inboundRatio: 30,
  skew: 40,
  dispatch: 'fifo-nearest',
  congestionWeight: 5,
  routing: 'shortest',
  durationMin: 60,
  seed: 1,
}

type NumericKey = { [K in keyof SimConfig]: SimConfig[K] extends number ? K : never }[keyof SimConfig]

export interface NumberField {
  key: NumericKey
  label: string
  unit: string
  min: number
  max: number
  step: number
  hint?: string
}

export const FIELD_GROUPS: { title: string; fields: NumberField[] }[] = [
  {
    title: 'レイアウト',
    fields: [
      { key: 'aisles', label: '縦通路の本数', unit: '本', min: 2, max: 20, step: 1 },
      { key: 'blocks', label: '棚ブロックの段数', unit: '段', min: 1, max: 5, step: 1, hint: '段の間に横通路が入ります' },
      { key: 'blockLength', label: '棚ブロックの長さ', unit: 'セル', min: 2, max: 20, step: 1 },
      { key: 'stations', label: 'ステーション数', unit: 'か所', min: 1, max: 20, step: 1, hint: '下端の入出庫口' },
    ],
  },
  {
    title: 'AGV',
    fields: [
      { key: 'agvCount', label: '台数', unit: '台', min: 1, max: 60, step: 1 },
      { key: 'speed', label: '走行速度', unit: 'm/s', min: 0.1, max: 5, step: 0.1 },
      { key: 'cellSize', label: '1セルの長さ', unit: 'm', min: 0.5, max: 5, step: 0.1 },
      { key: 'serviceSec', label: '積込・荷下ろし時間', unit: '秒', min: 1, max: 300, step: 1, hint: '作業中のAGVは通路をふさぎます' },
    ],
  },
  {
    title: '搬送要求',
    fields: [
      { key: 'tasksPerHour', label: '発生件数', unit: '件/時', min: 1, max: 5000, step: 10 },
      { key: 'inboundRatio', label: '入庫の割合', unit: '%', min: 0, max: 100, step: 5, hint: '残りは出庫' },
      { key: 'skew', label: '人気通路への集中度', unit: '%', min: 0, max: 100, step: 5, hint: 'この割合の要求が中央2割の通路に集中します' },
    ],
  },
  {
    title: '実行条件',
    fields: [
      { key: 'durationMin', label: 'シミュレーション時間', unit: '分', min: 5, max: 240, step: 5 },
      { key: 'seed', label: '乱数シード', unit: '', min: 0, max: 999999, step: 1, hint: '同じ値なら結果も同じです' },
    ],
  },
]

export const WEIGHT_FIELD: NumberField = {
  key: 'congestionWeight', label: '混雑ペナルティ', unit: 'セル/台', min: 0, max: 50, step: 1,
  hint: '周辺のAGV1台を何セルぶんの遠さとみなすか',
}

export const FLOAT_KEYS: NumericKey[] = ['speed', 'cellSize']

/** 外部（保存済み設定・ログ）から来た値を検証し、不足や範囲外を補正する。 */
export function sanitizeConfig(raw: unknown): SimConfig {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out: SimConfig = { ...DEFAULT_CONFIG }
  for (const f of [...FIELD_GROUPS.flatMap((g) => g.fields), WEIGHT_FIELD]) {
    const v = src[f.key]
    if (typeof v !== 'number' || !Number.isFinite(v)) continue
    const clamped = Math.min(f.max, Math.max(f.min, v))
    out[f.key] = FLOAT_KEYS.includes(f.key) ? clamped : Math.round(clamped)
  }
  if (typeof src.oneWay === 'boolean') out.oneWay = src.oneWay
  if (typeof src.dispatch === 'string' && Object.hasOwn(DISPATCH_METHODS, src.dispatch)) out.dispatch = src.dispatch as DispatchMethod
  if (typeof src.routing === 'string' && Object.hasOwn(ROUTINGS, src.routing)) out.routing = src.routing as Routing
  return out
}
