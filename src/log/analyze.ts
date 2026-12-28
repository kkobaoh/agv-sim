import { buildLayout, type Layout } from '../sim/layout'
import type { AgvState, SimLog } from './types'

export type Category = 'loaded' | 'congested' | 'service' | 'empty' | 'idle'
const CATEGORY: Record<AgvState, Category> = {
  to_drop: 'loaded', moving: 'loaded', to_pickup: 'empty',
  waiting: 'congested', yielding: 'congested',
  loading: 'service', unloading: 'service', idle: 'idle',
}

export interface Segment { start: number; end: number; cell: number; state: AgvState }
export interface TaskTimes { created?: number; assigned?: number; picked?: number; done?: number }

/** ログを一度だけ走査して作る索引。期間を変えた再集計はこれに対して行う */
export interface LogIndex {
  width: number
  height: number
  layout: Layout | null
  zone: string[]
  endTime: number
  tracks: { agv: string; segments: Segment[] }[]
  tasks: TaskTimes[]
  /** 空車・積載の区別がないログか */
  genericMoving: boolean
}

export function indexLog(log: SimLog): LogIndex {
  let layout = log.config ? buildLayout(log.config) : null
  let maxX = 0
  let maxY = 0
  for (const r of log.rows) {
    if (r.type !== 'pos') continue
    maxX = Math.max(maxX, r.x)
    maxY = Math.max(maxY, r.y)
  }
  if (layout && (maxX >= layout.width || maxY >= layout.height)) layout = null
  const width = layout?.width ?? maxX + 1
  const height = layout?.height ?? maxY + 1

  const tracks = new Map<string, Segment[]>()
  const tasks = new Map<string, TaskTimes>()
  let genericMoving = false
  for (const r of log.rows) {
    if (r.type === 'pos') {
      if (r.state === 'moving') genericMoving = true
      let segs = tracks.get(r.agv)
      if (!segs) tracks.set(r.agv, (segs = []))
      const last = segs.at(-1)
      if (last) last.end = r.time
      segs.push({ start: r.time, end: log.endTime, cell: r.y * width + r.x, state: r.state })
    } else {
      let t = tasks.get(r.task)
      if (!t) tasks.set(r.task, (t = {}))
      t[r.type.slice('task_'.length) as keyof TaskTimes] = r.time
    }
  }
  return {
    width, height, layout,
    zone: layout?.zone ?? gridZones(width, height),
    endTime: log.endTime,
    tracks: [...tracks].map(([agv, segments]) => ({ agv, segments })).sort((a, b) => a.agv.localeCompare(b.agv, 'ja', { numeric: true })),
    tasks: [...tasks.values()],
    genericMoving,
  }
}

const GRID = 5
/** レイアウト不明のログは 5×5 セルの区画で集計する */
function gridZones(width: number, height: number): string[] {
  return Array.from({ length: width * height }, (_, i) => {
    const x = Math.floor((i % width) / GRID) * GRID
    const y = Math.floor(Math.floor(i / width) / GRID) * GRID
    return `エリア x${x}–${Math.min(x + GRID, width) - 1} / y${y}–${Math.min(y + GRID, height) - 1}`
  })
}

export interface Hotspot {
  zone: string
  congestedSec: number
  /** 全渋滞時間に占める割合 0..1 */
  share: number
  peakStart: number
  peakEnd: number
  cells: number[]
}

export interface Analysis {
  from: number
  to: number
  congestedSec: Float64Array
  visits: Float64Array
  composition: Record<Category, number>
  /** 稼働時間（空き以外）に占める渋滞の割合 0..1 */
  congestionRate: number
  utilization: number
  emptyRatio: number | null
  done: number
  throughput: number
  leadMean: number | null
  leadP95: number | null
  timeline: { start: number; end: number; congested: number }[]
  hotspots: Hotspot[]
}

const BUCKETS = 48
const BUCKET_STEPS = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600]

export function analyze(index: LogIndex, from = 0, to = index.endTime): Analysis {
  const n = index.width * index.height
  const congestedSec = new Float64Array(n)
  const visits = new Float64Array(n)
  const composition: Record<Category, number> = { loaded: 0, congested: 0, service: 0, empty: 0, idle: 0 }

  const span = Math.max(to - from, 1e-9)
  const step = BUCKET_STEPS.find((s) => span / s <= BUCKETS) ?? Math.ceil(span / BUCKETS / 3600) * 3600
  const bucketCount = Math.max(1, Math.ceil(span / step - 1e-9))
  const total = new Float64Array(bucketCount)
  const zones = new Map<string, { sec: number; buckets: Float64Array; cells: Set<number> }>()

  for (const { segments } of index.tracks) {
    let prevCell = -1
    for (const s of segments) {
      const a = Math.max(s.start, from)
      const b = Math.min(s.end, to)
      if (b <= a) continue
      if (s.cell !== prevCell) visits[s.cell]++
      prevCell = s.cell
      const cat = CATEGORY[s.state]
      composition[cat] += b - a
      if (cat !== 'congested') continue
      congestedSec[s.cell] += b - a
      const name = index.zone[s.cell] || '通路外'
      let z = zones.get(name)
      if (!z) zones.set(name, (z = { sec: 0, buckets: new Float64Array(bucketCount), cells: new Set() }))
      z.sec += b - a
      z.cells.add(s.cell)
      for (let k = Math.floor((a - from) / step); k < bucketCount; k++) {
        const lo = Math.max(a, from + k * step)
        const hi = Math.min(b, from + (k + 1) * step)
        if (hi <= lo) break
        total[k] += hi - lo
        z.buckets[k] += hi - lo
      }
    }
  }

  const bucketStart = (k: number) => from + k * step
  const bucketEnd = (k: number) => Math.min(to, from + (k + 1) * step)
  const hotspots = [...zones]
    .map(([zone, z]): Hotspot => {
      const peak = z.buckets.indexOf(Math.max(...z.buckets))
      return {
        zone,
        congestedSec: z.sec,
        share: z.sec / composition.congested,
        peakStart: bucketStart(peak),
        peakEnd: bucketEnd(peak),
        cells: [...z.cells],
      }
    })
    .sort((a, b) => b.congestedSec - a.congestedSec)

  // 終端ちょうどの完了も数えるため右端を含める
  const finished = index.tasks.filter((t) => t.done !== undefined && t.done >= from && t.done <= to)
  const leads = finished.filter((t) => t.created !== undefined).map((t) => t.done! - t.created!).sort((a, b) => a - b)
  const all = Object.values(composition).reduce((a, b) => a + b, 0)
  const active = all - composition.idle
  const travel = composition.empty + composition.loaded

  return {
    from, to, congestedSec, visits, composition,
    congestionRate: active ? composition.congested / active : 0,
    utilization: all ? active / all : 0,
    emptyRatio: index.genericMoving || !travel ? null : composition.empty / travel,
    done: finished.length,
    throughput: (finished.length / span) * 3600,
    leadMean: leads.length ? leads.reduce((a, b) => a + b, 0) / leads.length : null,
    leadP95: leads.length ? leads[Math.ceil(leads.length * 0.95) - 1] : null,
    timeline: Array.from(total, (sec, k) => ({
      start: bucketStart(k),
      end: bucketEnd(k),
      congested: sec / (bucketEnd(k) - bucketStart(k)),
    })),
    hotspots,
  }
}

/** 時刻 t における各AGVの位置（再生用） */
export function positionsAt(index: LogIndex, t: number): { agv: string; cell: number; state: AgvState }[] {
  const result = []
  for (const { agv, segments } of index.tracks) {
    let lo = 0
    let hi = segments.length - 1
    if (hi < 0 || segments[0].start > t) continue
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (segments[mid].start <= t) lo = mid
      else hi = mid - 1
    }
    result.push({ agv, cell: segments[lo].cell, state: segments[lo].state })
  }
  return result
}

export const isCongested = (s: AgvState) => CATEGORY[s] === 'congested'
