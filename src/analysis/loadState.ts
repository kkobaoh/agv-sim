import type { AgvStatus } from "../types/log";

/** 受け渡し中が終わるたびに、ワークの有無が入れ替わる */
export function nextLoaded(loaded: boolean, prev: AgvStatus, next: AgvStatus): boolean {
  return prev === "transferring" && next !== "transferring" ? !loaded : loaded;
}
