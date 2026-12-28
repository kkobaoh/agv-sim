import type { AgvState, PosRow, SimLog, TaskEvent } from '../log/types'
import type { SimConfig } from './config'
import { dispatchers } from './dispatch'
import { buildLayout, distanceField } from './layout'
import { createRng, pick } from './rng'

interface Task { id: number; pickup: number; drop: number; created: number }

interface Agv {
  id: number
  cell: number
  phase: 'idle' | 'to_pickup' | 'loading' | 'to_drop' | 'unloading'
  task: Task | null
  goal: number
  /** goal までの残りコスト */
  field: Float64Array | null
  serviceLeft: number
  /** 現在の区間を走り始めたステップ。古いほど優先度が高い */
  since: number
  next: number
  last: PosRow | null
}

const CROWD_RADIUS = 3
/** 混雑回避経路: 渋滞の記憶が薄れる速さ（1ステップあたり）と、コストへの換算係数 */
const HEAT_DECAY = 0.98
const HEAT_COST = 1

/**
 * 1ステップ = 1セルの走行時間、1セルに入れるのは1台だけ、という離散時間モデル。
 * 衝突回避は PIBT（優先度継承つきの押し出し）で行う。
 */
export function simulate(config: SimConfig): SimLog {
  const layout = buildLayout(config)
  const { width } = layout
  const cellCount = layout.kind.length
  if (config.agvCount > layout.road.length / 2) {
    throw new Error(`AGVが多すぎます。このレイアウトでは${Math.floor(layout.road.length / 2)}台までです。`)
  }
  const stepSec = config.cellSize / config.speed
  const steps = Math.max(1, Math.round((config.durationMin * 60) / stepSec))
  const endTime = steps * stepSec
  const serviceSteps = Math.max(1, Math.round(config.serviceSec / stepSec))

  // 需要・制御で乱数列を分け、配車手法を変えても同じ需要で比較できるようにする
  const demand = generateTasks(config, layout, endTime)
  const rng = createRng(config.seed ^ 0x5bd1e995)

  const rows: SimLog['rows'] = []
  const name = (a: Agv) => `AGV${String(a.id + 1).padStart(2, '0')}`
  const logTask = (type: TaskEvent, time: number, task: Task, cell: number, agv?: Agv) =>
    rows.push({ type, time, agv: agv ? name(agv) : '', x: cell % width, y: Math.floor(cell / width), task: `T${task.id}` })

  const fieldCache = new Map<number, Float64Array>()
  const shortestField = (goal: number) => {
    let f = fieldCache.get(goal)
    if (!f) fieldCache.set(goal, (f = distanceField(layout, goal)))
    return f
  }
  const heat = new Float64Array(cellCount)

  const starts = [...layout.road]
  const agvs: Agv[] = Array.from({ length: config.agvCount }, (_, id) => {
    const cell = starts.splice(Math.floor(rng() * starts.length), 1)[0]
    return { id, cell, phase: 'idle', task: null, goal: cell, field: null, serviceLeft: 0, since: 0, next: -1, last: null }
  })

  const head = (a: Agv, phase: 'to_pickup' | 'to_drop', goal: number, step: number) => {
    a.phase = phase
    a.goal = goal
    a.since = step
    a.field =
      config.routing === 'avoid' ? distanceField(layout, goal, heat.map((h) => h * HEAT_COST)) : shortestField(goal)
  }

  const occupiedNow = new Int32Array(cellCount).fill(-1)
  const occupiedNext = new Int32Array(cellCount).fill(-1)

  /** a の移動先を決める。先客がいれば優先度を継承させて押し出す。 */
  const plan = (a: Agv): boolean => {
    const field = a.field
    const here = a.cell
    const options = [...layout.out[here], here].map((cell) => ({
      cell,
      cost: field ? field[cell] : cell === here ? 0 : 1,
      busy: occupiedNow[cell] >= 0 && cell !== here ? 1 : 0,
      tie: rng(),
    }))
    options.sort((p, q) => p.cost - q.cost || p.busy - q.busy || p.tie - q.tie)
    for (const { cell } of options) {
      if (occupiedNext[cell] >= 0) continue
      const other = occupiedNow[cell] >= 0 ? agvs[occupiedNow[cell]] : null
      if (other && other !== a && other.next === here) continue // すれ違い禁止
      a.next = cell
      occupiedNext[cell] = a.id
      if (other && other !== a && other.next < 0 && !plan(other)) continue
      return true
    }
    a.next = here
    occupiedNext[here] = a.id
    return false
  }

  const crowd = (cell: number, agvId: number) => {
    const near = (c: number) =>
      Math.abs((c % width) - (cell % width)) + Math.abs(Math.floor(c / width) - Math.floor(cell / width)) <= CROWD_RADIUS
    let count = 0
    for (const a of agvs) if (a.id !== agvId && (near(a.cell) || (a.phase !== 'idle' && near(a.goal)))) count++
    return count
  }

  const open: Task[] = []
  let nextTask = 0

  for (let step = 0; step < steps; step++) {
    const now = step * stepSec

    while (nextTask < demand.length && demand[nextTask].created <= now) {
      const t = demand[nextTask++]
      open.push(t)
      logTask('task_created', t.created, t, t.pickup)
    }

    for (const a of agvs) {
      if (a.serviceLeft > 0 || !a.task) continue
      if (a.phase === 'loading') {
        logTask('task_picked', now, a.task, a.cell, a)
        head(a, 'to_drop', a.task.drop, step)
      } else if (a.phase === 'unloading') {
        logTask('task_done', now, a.task, a.cell, a)
        a.phase = 'idle'
        a.task = null
        a.field = null
        a.since = step
      }
    }

    const idle = agvs.filter((a) => a.phase === 'idle')
    if (idle.length && open.length) {
      const pairs = dispatchers[config.dispatch](
        idle.map((a) => ({ id: a.id, cell: a.cell, idleSince: a.since })),
        open,
        {
          now,
          rng,
          distance: (from, to) => shortestField(to)[from],
          crowd,
          congestionWeight: config.congestionWeight,
        },
      )
      for (const [agvId, taskId] of pairs) {
        const i = open.findIndex((t) => t.id === taskId)
        const [task] = open.splice(i, 1)
        const a = agvs[agvId]
        a.task = task
        head(a, 'to_pickup', task.pickup, step)
        logTask('task_assigned', now, task, a.cell, a)
      }
    }

    for (const a of agvs) {
      if (a.cell !== a.goal) continue
      if (a.phase === 'to_pickup') a.phase = 'loading'
      else if (a.phase === 'to_drop') a.phase = 'unloading'
      else continue
      a.serviceLeft = serviceSteps
    }

    occupiedNow.fill(-1)
    occupiedNext.fill(-1)
    for (const a of agvs) {
      occupiedNow[a.cell] = a.id
      a.next = -1
    }
    // 荷役中のAGVは動かせないので最初に確定する
    for (const a of agvs) {
      if (a.serviceLeft > 0) {
        a.next = a.cell
        occupiedNext[a.cell] = a.id
      }
    }
    const order = agvs
      .filter((a) => a.next < 0)
      .sort((p, q) => Number(p.phase === 'idle') - Number(q.phase === 'idle') || p.since - q.since || p.id - q.id)
    for (const a of order) if (a.next < 0) plan(a)

    for (let i = 0; i < cellCount; i++) heat[i] *= HEAT_DECAY
    for (const a of agvs) {
      let state: AgvState = a.phase
      if ((a.phase === 'to_pickup' || a.phase === 'to_drop') && a.field) {
        if (a.next === a.cell) state = 'waiting'
        else if (a.field[a.next] > a.field[a.cell]) state = 'yielding'
        if (state === 'waiting' || state === 'yielding') heat[a.cell] += 1
      }
      const x = a.cell % width
      const y = Math.floor(a.cell / width)
      const task = a.task ? `T${a.task.id}` : ''
      const last = a.last
      if (!last || last.x !== x || last.y !== y || last.state !== state || last.task !== task) {
        a.last = { type: 'pos', time: now, agv: name(a), x, y, state, task }
        rows.push(a.last)
      }
      if (a.serviceLeft > 0) a.serviceLeft--
      a.cell = a.next
    }
  }
  return { rows, endTime, config }
}

function generateTasks(config: SimConfig, layout: ReturnType<typeof buildLayout>, endTime: number): Task[] {
  const rng = createRng(config.seed)
  const all = layout.storageByAisle.flat()
  const hotCount = Math.max(1, Math.round(config.aisles * 0.2))
  const hotFrom = Math.floor((config.aisles - hotCount) / 2)
  const hot = layout.storageByAisle.slice(hotFrom, hotFrom + hotCount).flat()
  const tasks: Task[] = []
  const meanGap = 3600 / config.tasksPerHour
  for (let t = -Math.log(1 - rng()) * meanGap; t < endTime; t -= Math.log(1 - rng()) * meanGap) {
    const storage = pick(rng, rng() * 100 < config.skew ? hot : all)
    const station = pick(rng, layout.stations)
    const inbound = rng() * 100 < config.inboundRatio
    tasks.push({
      id: tasks.length + 1,
      pickup: inbound ? station : storage,
      drop: inbound ? storage : station,
      created: t,
    })
  }
  return tasks
}
