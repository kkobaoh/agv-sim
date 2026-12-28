export interface PointDistance {
  from: string;
  to: string;
  distanceMm: number;
}

export interface Equipment {
  id: string;
  pointId: string;
  /** AGVが装置の上にいる位置から、受け渡し場所までの高さ */
  transferHeightMm: number;
}

/** pointDistances は隣同士だけ。距離がある組み合わせ = 通路 */
export interface MapInfo {
  pointIds: string[];
  pointDistances: PointDistance[];
  equipments: Equipment[];
}

/**
 * layout.json の形式。白いラインごとに、通るポイントのIDを順に書く。
 * right は左から右、down は上から下。間隔はAPIの距離から決まるので書かない
 */
export interface LayoutFile {
  lines: { direction: "right" | "down"; points: string[] }[];
}
