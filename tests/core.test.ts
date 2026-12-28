import { describe, expect, it } from 'vitest'
import { analyze, indexLog } from '../src/log/analyze'
import { parseCsv, toCsv } from '../src/log/csv'
import { DEFAULT_CONFIG, DISPATCH_METHODS, sanitizeConfig, type DispatchMethod, type SimConfig } from '../src/sim/config'
import { hungarian } from '../src/sim/dispatch'
import { buildLayout } from '../src/sim/layout'
import { simulate } from '../src/sim/simulate'

const run = (c: Partial<SimConfig>) => simulate({ ...DEFAULT_CONFIG, durationMin: 30, ...c })
const methods = Object.keys(DISPATCH_METHODS) as DispatchMethod[]

/** 全AGVの軌跡を検査: 同じセルに2台いない、すれ違わない、隣接セルにしか（一方通行を守って）動かない */
function assertPhysical(log: ReturnType<typeof simulate>) {
  const config = log.config!
  const layout = buildLayout(config)
  const step = config.cellSize / config.speed
  const index = indexLog(log)
  const steps = Math.round(log.endTime / step)
  const grid = index.tracks.map(({ segments }) => {
    const cells = new Int32Array(steps)
    for (const s of segments) cells.fill(s.cell, Math.round(s.start / step), Math.round(s.end / step))
    return cells
  })
  let bad = 0
  for (let k = 0; k < steps; k++) {
    if (new Set(grid.map((g) => g[k])).size !== grid.length) bad++
    if (k === 0) continue
    const moved = new Set<string>()
    for (const g of grid) {
      if (g[k] === g[k - 1]) continue
      if (!layout.out[g[k - 1]].includes(g[k])) bad++
      if (moved.has(`${g[k]}>${g[k - 1]}`)) bad++
      moved.add(`${g[k - 1]}>${g[k]}`)
    }
  }
  expect(bad).toBe(0)
}

describe('simulate', () => {
  it.each(methods)('%s: 衝突せず、最後まで搬送が進む', (dispatch) => {
    for (const oneWay of [false, true]) {
      const log = run({ dispatch, oneWay, agvCount: 30, tasksPerHour: 1500 })
      assertPhysical(log)
      const index = indexLog(log)
      const late = analyze(index, log.endTime * 0.8, log.endTime)
      expect(late.done).toBeGreaterThan(10)
    }
  })

  it('小さなレイアウトに上限近くまで詰めても止まらない', () => {
    for (const seed of [1, 2, 3]) {
      for (const oneWay of [false, true]) {
        const log = run({ aisles: 2, blocks: 1, blockLength: 4, stations: 1, agvCount: 8, oneWay, seed, tasksPerHour: 2000 })
        assertPhysical(log)
        expect(analyze(indexLog(log), log.endTime * 0.8, log.endTime).done).toBeGreaterThan(3)
      }
    }
  })

  it('混雑回避経路・小数の速度でも成立する', () => {
    const log = run({ routing: 'avoid', speed: 1.3, cellSize: 0.8 })
    assertPhysical(log)
    expect(analyze(indexLog(log)).done).toBeGreaterThan(100)
  })

  it('同じシードなら同じログ、手法を変えても需要は同じ', () => {
    expect(toCsv(run({ seed: 7 }))).toBe(toCsv(run({ seed: 7 })))
    const demand = (d: DispatchMethod) => run({ dispatch: d }).rows.filter((r) => r.type === 'task_created')
    expect(demand('hungarian')).toEqual(demand('fifo-random'))
  })

  it('AGVが多すぎるときは説明つきで失敗する', () => {
    expect(() => run({ aisles: 2, blocks: 1, blockLength: 2, agvCount: 60 })).toThrow(/AGVが多すぎます/)
  })
})

describe('hungarian', () => {
  it('貪欲法では外す最適解を見つける', () => {
    expect(hungarian([[1, 2], [1, 10]])).toEqual([1, 0])
    expect(hungarian([[5, 1, 9]])).toEqual([1])
  })
})

describe('analyze', () => {
  const csv = `time,type,agv,x,y,state,task
0,task_created,,0,0,,T1
0,pos,A,0,0,to_pickup,T1
10,pos,A,1,0,waiting,T1
40,pos,A,1,0,to_drop,T1
50,pos,A,7,0,idle,
50,task_done,A,7,0,,T1
0,pos,B,7,1,yielding,
20,pos,B,6,1,idle,
100,end,,,,,`
  const index = indexLog(parseCsv(csv))

  it('セル・区画・時間帯ごとに渋滞時間を集計する', () => {
    const a = analyze(index)
    expect(a.congestedSec[1]).toBe(30)
    expect(a.congestedSec[index.width + 7]).toBe(20)
    expect(a.hotspots.map((h) => [h.zone, h.congestedSec])).toEqual([['エリア x0–4 / y0–1', 30], ['エリア x5–7 / y0–1', 20]])
    expect(a.composition).toEqual({ empty: 10, congested: 50, loaded: 10, idle: 130, service: 0 })
    expect(a.congestionRate).toBeCloseTo(50 / 70)
    expect(a.leadMean).toBe(50)
    expect(a.timeline.reduce((s, b) => s + b.congested * (b.end - b.start), 0)).toBeCloseTo(50)
  })

  it('期間で切り出せる', () => {
    const a = analyze(index, 15, 30)
    expect(a.composition.congested).toBe(20)
    expect(a.done).toBe(0)
    expect(a.leadMean).toBeNull()
  })
})

describe('csv', () => {
  it('書き出して読み直しても解析結果が一致する', () => {
    const log = run({ speed: 1.3 })
    const back = parseCsv(toCsv(log))
    expect(back.config).toEqual(log.config)
    const [a, b] = [analyze(indexLog(log)), analyze(indexLog(back))]
    expect(b.done).toBe(a.done)
    expect(b.hotspots[0].zone).toBe(a.hotspots[0].zone)
    expect(b.congestionRate).toBeCloseTo(a.congestionRate, 3)
  })

  it('stateのない日時つきログは滞在時間から渋滞を推定する', () => {
    const log = parseCsv(`agv,time,x,y
A,2026-01-01T09:00:00,0,0
A,2026-01-01T09:00:02,1,0
A,2026-01-01T09:00:04,2,0
A,2026-01-01T09:00:10,2,0
A,2026-01-01T09:00:24,3,0
A,2026-01-01T09:00:26,4,0`)
    expect(log.endTime).toBe(26)
    const a = analyze(indexLog(log))
    expect(a.congestedSec[2]).toBe(18)
    expect(a.composition.congested).toBe(18)
    expect(a.emptyRatio).toBeNull()
  })

  it.each([
    ['foo,bar\n1,2', /time/],
    ['time,agv,x,y\nabc,A,0,0', /2行目.*time/],
    ['time,agv,x,y\n1,A,,0', /2行目.*x, y/],
    ['time,agv,x,y,state\n1,A,0,0,flying', /2行目.*flying/],
    ['time,agv,x,y', /1件もありません/],
  ])('不正なログは場所を示して拒否する %#', (text, message) => {
    expect(() => parseCsv(text)).toThrow(message)
  })

  it('壊れた設定は補正する', () => {
    expect(sanitizeConfig({ aisles: 9999, agvCount: 'x', dispatch: 'toString' })).toEqual({ ...DEFAULT_CONFIG, aisles: 20 })
  })
})
