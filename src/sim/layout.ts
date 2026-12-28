import type { SimConfig } from './config'

export type CellKind = 'rack' | 'aisle' | 'cross' | 'station'

export interface Layout {
  width: number
  height: number
  kind: CellKind[]
  /** 進入可能な隣接セル（一方通行を反映した有向グラフ） */
  out: number[][]
  into: number[][]
  /** 棚に面した積込・格納地点。通路番号ごと */
  storageByAisle: number[][]
  stations: number[]
  /** 走行可能セルの一覧 */
  road: number[]
  /** セルごとの区画名（混雑ランキングの集計単位） */
  zone: string[]
}

type LayoutConfig = Pick<SimConfig, 'aisles' | 'blocks' | 'blockLength' | 'stations' | 'oneWay'>

const PITCH = 3 // 通路1 + 棚2

/**
 * 行の構成（上から）: 横通路 / (棚ブロック / 横通路) × blocks / ステーション列
 * 行き止まりがない構造なので、PIBT による押し出しが必ず成立する。
 */
export function buildLayout(c: LayoutConfig): Layout {
  const width = (c.aisles - 1) * PITCH + 1
  const height = 1 + c.blocks * (c.blockLength + 1) + 1
  const n = width * height
  const kind: CellKind[] = new Array(n)
  const zone: string[] = new Array(n)
  const storageByAisle: number[][] = Array.from({ length: c.aisles }, () => [])
  const road: number[] = []

  for (let y = 0; y < height; y++) {
    const isStationRow = y === height - 1
    const isCross = !isStationRow && y % (c.blockLength + 1) === 0
    const band = Math.floor(y / (c.blockLength + 1))
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const near = Math.round(x / PITCH)
      if (isStationRow) {
        kind[i] = 'cross'
        zone[i] = `ステーション列・縦通路${near + 1}付近`
      } else if (isCross) {
        kind[i] = 'cross'
        zone[i] = `横通路${band + 1}・縦通路${near + 1}付近`
      } else if (x % PITCH === 0) {
        kind[i] = 'aisle'
        zone[i] = `縦通路${near + 1}・${band + 1}段目`
        storageByAisle[near].push(i)
      } else {
        kind[i] = 'rack'
        zone[i] = ''
        continue
      }
      road.push(i)
    }
  }

  const stations: number[] = []
  for (let s = 0; s < c.stations; s++) {
    const x = Math.floor(((s + 0.5) * width) / c.stations)
    const i = (height - 1) * width + Math.min(x, width - 1)
    if (stations.includes(i)) continue
    stations.push(i)
    kind[i] = 'station'
  }

  const out: number[][] = Array.from({ length: n }, () => [])
  const into: number[][] = Array.from({ length: n }, () => [])
  const link = (a: number, b: number) => {
    out[a].push(b)
    into[b].push(a)
  }
  for (const i of road) {
    const x = i % width
    if (x + 1 < width && kind[i + 1] !== 'rack') {
      link(i, i + 1)
      link(i + 1, i)
    }
    const below = i + width
    if (below < n && kind[below] !== 'rack') {
      const onAisle = kind[i] === 'aisle' || kind[below] === 'aisle'
      const goesDown = (x / PITCH) % 2 === 0
      if (!c.oneWay || !onAisle || goesDown) link(i, below)
      if (!c.oneWay || !onAisle || !goesDown) link(below, i)
    }
  }
  return { width, height, kind, out, into, storageByAisle, stations, road, zone }
}

/** goal までの残りコストを全セルについて求める（goal から逆向きの Dijkstra）。 */
export function distanceField(layout: Layout, goal: number, cost?: Float64Array): Float64Array {
  const dist = new Float64Array(layout.kind.length).fill(Infinity)
  dist[goal] = 0
  if (!cost) {
    const queue = [goal]
    for (let h = 0; h < queue.length; h++) {
      const v = queue[h]
      for (const u of layout.into[v]) {
        if (dist[u] === Infinity) {
          dist[u] = dist[v] + 1
          queue.push(u)
        }
      }
    }
    return dist
  }
  const heap: [number, number][] = [[0, goal]]
  while (heap.length) {
    const [d, v] = heapPop(heap)
    if (d > dist[v]) continue
    for (const u of layout.into[v]) {
      const nd = d + 1 + cost[v]
      if (nd < dist[u]) {
        dist[u] = nd
        heapPush(heap, [nd, u])
      }
    }
  }
  return dist
}

function heapPush(h: [number, number][], item: [number, number]) {
  let i = h.length
  h.push(item)
  while (i > 0) {
    const p = (i - 1) >> 1
    if (h[p][0] <= item[0]) break
    h[i] = h[p]
    i = p
  }
  h[i] = item
}

function heapPop(h: [number, number][]): [number, number] {
  const top = h[0]
  const last = h.pop()!
  const n = h.length
  if (n === 0) return top
  let i = 0
  for (;;) {
    let c = 2 * i + 1
    if (c >= n) break
    if (c + 1 < n && h[c + 1][0] < h[c][0]) c++
    if (h[c][0] >= last[0]) break
    h[i] = h[c]
    i = c
  }
  h[i] = last
  return top
}
