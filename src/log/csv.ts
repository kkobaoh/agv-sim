import { sanitizeConfig } from '../sim/config'
import { AGV_STATES, TASK_EVENTS, type AgvState, type SimLog, type TaskEvent } from './types'

const HEADER = ['time', 'type', 'agv', 'x', 'y', 'state', 'task'] as const
const CONFIG_PREFIX = '#config='
const MAX_COORD = 300

const num = (v: number) => String(Math.round(v * 1000) / 1000)

export function toCsv(log: SimLog): string {
  const lines: string[] = []
  if (log.config) lines.push(CONFIG_PREFIX + JSON.stringify(log.config))
  lines.push(HEADER.join(','))
  for (const r of log.rows) {
    lines.push([num(r.time), r.type, r.agv, r.x, r.y, r.type === 'pos' ? r.state : '', r.task].join(','))
  }
  lines.push(`${num(log.endTime)},end,,,,,`)
  return lines.join('\n') + '\n'
}

/** 秒数、または日時文字列（2026-01-01T09:00:00 など）を秒に変換する */
function parseTime(s: string): { value: number; absolute: boolean } {
  const n = Number(s)
  if (s !== '' && Number.isFinite(n)) return { value: n, absolute: false }
  return { value: Date.parse(s) / 1000, absolute: true }
}

export function parseCsv(text: string): SimLog {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  let config: SimLog['config'] = null
  let col: Record<string, number> | null = null
  let endTime = -Infinity
  let minTime = Infinity
  let hasAbsolute = false
  const rows: SimLog['rows'] = []
  /** state 列が空の pos 行。滞在時間から渋滞を推定する */
  const unknown = new Set<object>()

  lines.forEach((line, index) => {
    const fail = (msg: string): never => {
      throw new Error(`${index + 1}行目: ${msg}`)
    }
    if (!line.trim()) return
    if (line.startsWith('#')) {
      if (line.startsWith(CONFIG_PREFIX)) {
        try {
          config = sanitizeConfig(JSON.parse(line.slice(CONFIG_PREFIX.length)))
        } catch {
          fail('#config の JSON を読めません')
        }
      }
      return
    }
    const cells = line.split(',').map((c) => c.trim().replace(/^"(.*)"$/, '$1'))
    if (!col) {
      col = Object.fromEntries(cells.map((c, i) => [c.toLowerCase(), i]))
      const missing = ['time', 'agv', 'x', 'y'].filter((k) => !(k in col!))
      if (missing.length) fail(`見出しに ${missing.join(', ')} 列がありません（必須: time, agv, x, y）`)
      return
    }
    const get = (k: string) => (col![k] === undefined ? '' : (cells[col![k]] ?? ''))
    const { value: time, absolute } = parseTime(get('time'))
    if (!Number.isFinite(time)) fail(`time「${get('time')}」を読めません`)
    hasAbsolute ||= absolute
    minTime = Math.min(minTime, time)
    endTime = Math.max(endTime, time)

    const type = get('type') || 'pos'
    if (type === 'end') return
    const x = Math.round(Number(get('x')))
    const y = Math.round(Number(get('y')))
    if (type === 'pos') {
      if (get('x') === '' || get('y') === '' || !Number.isFinite(x) || !Number.isFinite(y)) fail('x, y が数値ではありません')
      if (x < 0 || y < 0 || x > MAX_COORD || y > MAX_COORD) fail(`x, y は 0〜${MAX_COORD} のセル番号にしてください`)
      if (!get('agv')) fail('agv が空です')
      const state = get('state')
      if (state && !AGV_STATES.includes(state as AgvState)) fail(`state「${state}」は未対応です（${AGV_STATES.join(' / ')}）`)
      const row = { type: 'pos' as const, time, agv: get('agv'), x, y, state: (state || 'moving') as AgvState, task: get('task') }
      if (!state) unknown.add(row)
      rows.push(row)
    } else if (TASK_EVENTS.includes(type as TaskEvent)) {
      if (!get('task')) fail('task が空です')
      rows.push({ type: type as TaskEvent, time, agv: get('agv'), x: x || 0, y: y || 0, task: get('task') })
    } else fail(`type「${type}」は未対応です（pos / ${TASK_EVENTS.join(' / ')} / end）`)
  })

  if (!rows.some((r) => r.type === 'pos')) throw new Error('AGVの位置データ（pos 行）が1件もありません')
  if (hasAbsolute) {
    for (const r of rows) r.time -= minTime
    endTime -= minTime
  }
  rows.sort((a, b) => a.time - b.time)
  return { rows: unknown.size ? inferWaiting(rows, unknown, endTime) : rows, endTime, config }
}

/** state のないログ: 1セルの通過時間（中央値）を超えて同じセルに居た時間を渋滞とみなす */
function inferWaiting(rows: SimLog['rows'], unknown: Set<object>, endTime: number): SimLog['rows'] {
  type Stay = { row: Extract<SimLog['rows'][number], { type: 'pos' }>; end: number }
  const open = new Map<string, Stay>()
  const stays: Stay[] = []
  const kept: SimLog['rows'] = []
  for (const r of rows) {
    if (r.type !== 'pos') {
      kept.push(r)
      continue
    }
    const cur = open.get(r.agv)
    if (cur && unknown.has(r) && unknown.has(cur.row) && cur.row.x === r.x && cur.row.y === r.y) continue
    if (cur) cur.end = r.time
    const stay = { row: r, end: endTime }
    open.set(r.agv, stay)
    stays.push(stay)
    kept.push(r)
  }
  const passing = stays.filter((s) => unknown.has(s.row) && s.end > s.row.time).map((s) => s.end - s.row.time).sort((a, b) => a - b)
  const typical = passing[Math.floor(passing.length / 2)] ?? 0
  for (const s of stays) {
    // 通過ぶんは走行、残りを渋滞として2行に分ける
    if (unknown.has(s.row) && s.end - s.row.time > typical) kept.push({ ...s.row, time: s.row.time + typical, state: 'waiting' })
  }
  return kept.sort((a, b) => a.time - b.time)
}
