/** ポイントの番号（整数） */
export type PointId = number;

/**
 * パネルの種類（FlowHubと同じ4つ）。
 * normal = 通常、transfer = 受け渡し、standby = 待機、specialTransfer = 特殊消耗品の受け渡し
 */
export type PanelType = "normal" | "transfer" | "standby" | "specialTransfer";

/** パネル1枚と、その上でAGVが止まれる位置 */
export interface Point {
  id: PointId;
  panelType: PanelType;
}

/** 進める方向。aToB と bToA は一方通行、both は双方向 */
export type EdgeDirection = "aToB" | "bToA" | "both";

/** 隣り合う2つのポイントを結ぶ通路 */
export interface Edge {
  pointA: PointId;
  pointB: PointId;
  /** ポイントBから見た、ポイントAの角度（度）。マップの上（北）が0で、時計回り */
  angleDeg: number;
  distanceMm: number;
  direction: EdgeDirection;
}

/** ワークを受け渡す場所 */
export interface LoadPort {
  id: string;
  pointId: PointId;
  /** AGVがロードポートの上にいる位置から、受け渡し場所までの高さ */
  transferHeightMm: number;
}

export interface MapInfo {
  points: Point[];
  edges: Edge[];
  loadPorts: LoadPort[];
}
