import type { SimConfig } from '../sim/config'

export const AGV_STATES = ['idle', 'to_pickup', 'loading', 'to_drop', 'unloading', 'waiting', 'yielding', 'moving'] as const
/**
 * waiting: 進みたいが前が詰まって停止 / yielding: 他車に道を譲って目的地から遠ざかる
 * moving: 空車・積載の区別がない外部ログ用
 */
export type AgvState = (typeof AGV_STATES)[number]

export const TASK_EVENTS = ['task_created', 'task_assigned', 'task_picked', 'task_done'] as const
export type TaskEvent = (typeof TASK_EVENTS)[number]

/** AGVが「time 以降、次の行まで (x, y) に state でいる」ことを表す */
export interface PosRow { type: 'pos'; time: number; agv: string; x: number; y: number; state: AgvState; task: string }
export interface TaskRow { type: TaskEvent; time: number; agv: string; x: number; y: number; task: string }

export interface SimLog {
  rows: (PosRow | TaskRow)[]
  endTime: number
  /** 内蔵シミュレータのログのみ。外部ログでは null（レイアウト不明） */
  config: SimConfig | null
}
