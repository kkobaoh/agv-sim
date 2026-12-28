import type { DrawPoint } from "../geometry";

export interface PointMark extends DrawPoint {
  id: string;
  equipmentId: string | null;
  /** 上へ伸びる通路があるか。あればラベルを横にずらす */
  hasPathAbove: boolean;
}

export function LabelLayer({ points }: { points: PointMark[] }) {
  return (
    <g pointerEvents="none" stroke="#f8fafc" strokeWidth={4} paintOrder="stroke" fill="#0f172a">
      {points.map((p) =>
        p.equipmentId ? (
          <text
            key={p.id} x={p.hasPathAbove ? p.x + 22 : p.x} y={p.y - 25}
            textAnchor={p.hasPathAbove ? "start" : "middle"} fontSize={15} fontWeight={700}
          >
            {p.equipmentId}
            <tspan fontSize={12} fontWeight={400}> {p.id}</tspan>
          </text>
        ) : (
          <text key={p.id} x={p.x + 21} y={p.y - 22} fontSize={12} fill="#475569">{p.id}</text>
        ),
      )}
    </g>
  );
}
