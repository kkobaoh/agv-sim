import type { DispatchMethod } from './config'
import type { Rng } from './rng'

export interface IdleAgv { id: number; cell: number; idleSince: number }
export interface OpenTask { id: number; pickup: number; created: number }
export interface DispatchContext {
  now: number
  rng: Rng
  distance(from: number, to: number): number
  /** 指定セル周辺にいる、または向かっているAGVの台数（agvId自身は除く） */
  crowd(cell: number, agvId: number): number
  congestionWeight: number
}
/** [AGV id, タスク id] の組 */
export type Assignment = [number, number]

type Dispatcher = (idle: IdleAgv[], tasks: OpenTask[], ctx: DispatchContext) => Assignment[]

/** 古いタスクから順に、choose が選んだAGVを割り当てる */
const fifo =
  (choose: (rest: IdleAgv[], task: OpenTask, ctx: DispatchContext) => IdleAgv): Dispatcher =>
  (idle, tasks, ctx) => {
    const rest = [...idle]
    const result: Assignment[] = []
    for (const task of tasks) {
      if (!rest.length) break
      const agv = choose(rest, task, ctx)
      rest.splice(rest.indexOf(agv), 1)
      result.push([agv.id, task.id])
    }
    return result
  }

const minBy = <T>(xs: T[], f: (x: T) => number): T => {
  let best = xs[0]
  let bestValue = f(best)
  for (let i = 1; i < xs.length; i++) {
    const v = f(xs[i])
    if (v < bestValue) {
      best = xs[i]
      bestValue = v
    }
  }
  return best
}

/** コスト最小の (AGV, タスク) の組を1つずつ確定していく */
const greedyPairs = (idle: IdleAgv[], tasks: OpenTask[], cost: (a: IdleAgv, t: OpenTask) => number): Assignment[] => {
  const pairs = idle.flatMap((a) => tasks.map((t) => ({ a: a.id, t: t.id, c: cost(a, t) })))
  pairs.sort((p, q) => p.c - q.c || p.t - q.t || p.a - q.a)
  const usedA = new Set<number>()
  const usedT = new Set<number>()
  const result: Assignment[] = []
  for (const p of pairs) {
    if (usedA.has(p.a) || usedT.has(p.t)) continue
    usedA.add(p.a)
    usedT.add(p.t)
    result.push([p.a, p.t])
  }
  return result
}

/** 混雑考慮で比較対象にする、古い順のタスク件数 */
const CONGESTION_WINDOW = 10
/** 待ち1秒あたりのコスト減。後回しにされ続けるタスクを防ぐ */
const AGING = 0.05

export const dispatchers: Record<DispatchMethod, Dispatcher> = {
  'fifo-nearest': fifo((rest, t, ctx) => minBy(rest, (a) => ctx.distance(a.cell, t.pickup))),
  'fifo-longest-idle': fifo((rest) => minBy(rest, (a) => a.idleSince)),
  'fifo-random': fifo((rest, _t, ctx) => rest[Math.floor(ctx.rng() * rest.length)]),
  'nearest-pair': (idle, tasks, ctx) => greedyPairs(idle, tasks, (a, t) => ctx.distance(a.cell, t.pickup)),
  hungarian: (idle, tasks, ctx) => {
    const targets = tasks.slice(0, idle.length)
    const match = hungarian(targets.map((t) => idle.map((a) => ctx.distance(a.cell, t.pickup))))
    return targets.map((t, i) => [idle[match[i]].id, t.id])
  },
  'congestion-aware': (idle, tasks, ctx) =>
    greedyPairs(
      idle,
      tasks.slice(0, Math.max(CONGESTION_WINDOW, idle.length)),
      (a, t) =>
        ctx.distance(a.cell, t.pickup) + ctx.congestionWeight * ctx.crowd(t.pickup, a.id) - AGING * (ctx.now - t.created),
    ),
}

/** 最小コスト割当。cost は 行数 <= 列数。各行に割り当てる列番号を返す。 */
export function hungarian(cost: number[][]): number[] {
  const n = cost.length
  if (n === 0) return []
  const m = cost[0].length
  const u = new Array<number>(n + 1).fill(0)
  const v = new Array<number>(m + 1).fill(0)
  const p = new Array<number>(m + 1).fill(0)
  const way = new Array<number>(m + 1).fill(0)
  for (let i = 1; i <= n; i++) {
    p[0] = i
    let j0 = 0
    const minv = new Array<number>(m + 1).fill(Infinity)
    const used = new Array<boolean>(m + 1).fill(false)
    do {
      used[j0] = true
      const i0 = p[j0]
      let delta = Infinity
      let j1 = 0
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j]
        if (cur < minv[j]) {
          minv[j] = cur
          way[j] = j0
        }
        if (minv[j] < delta) {
          delta = minv[j]
          j1 = j
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]] += delta
          v[j] -= delta
        } else minv[j] -= delta
      }
      j0 = j1
    } while (p[j0] !== 0)
    do {
      const j1 = way[j0]
      p[j0] = p[j1]
      j0 = j1
    } while (j0)
  }
  const result = new Array<number>(n)
  for (let j = 1; j <= m; j++) if (p[j]) result[p[j] - 1] = j - 1
  return result
}
