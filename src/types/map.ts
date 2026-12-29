/** ポイントの番号（整数） */
export type PointId = number;

/**
 * パネルの種類（FlowHubと同じ4つ）。
 * normal = 通常、transfer = 受け渡し、standby = 待機、specialTransfer = 特殊消耗品の受け渡し
 */
export const PANEL_TYPES = ["normal", "transfer", "standby", "specialTransfer"] as const;
export type PanelType = (typeof PANEL_TYPES)[number];

/** パネル1枚と、その上でAGVが止まれる位置 */
export interface Point {
  id: PointId;
  panelType: PanelType;
}

/** 進める方向。aToB と bToA は一方通行、both は双方向 */
export const EDGE_DIRECTIONS = ["aToB", "bToA", "both"] as const;
export type EdgeDirection = (typeof EDGE_DIRECTIONS)[number];

/** 隣り合う2つのポイントを結ぶ通路 */
export interface Edge {
  pointA: PointId;
  pointB: PointId;
  /** ポイントBから見た、ポイントAの角度（度）。マップの上（北）が0で、時計回り */
  angleDeg: number;
  distanceMm: number;
  direction: EdgeDirection;
}

/**
 * ロードポートの向き。装置から見たもので、
 * load = 装置へワークを入れる専用、unload = 装置から取り出す専用、both = 両方
 */
export const LOAD_PORT_TYPES = ["load", "unload", "both"] as const;
export type LoadPortType = (typeof LOAD_PORT_TYPES)[number];

/**
 * 装置がワークを受け渡す場所。1つの装置に、複数あることもある。
 * ふつうは両方に使うものが1つで、まれに、ロード専用とアンロード専用が1対になっている
 */
export interface LoadPort {
  id: string;
  /** このロードポートを持つ装置 */
  equipmentId: string;
  type: LoadPortType;
  pointId: PointId;
  /** AGVがロードポートの上にいる位置から、受け渡し場所までの高さ */
  transferHeightMm: number;
}

export interface MapInfo {
  points: Point[];
  edges: Edge[];
  loadPorts: LoadPort[];
}
