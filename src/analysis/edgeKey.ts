import type { Edge, PointId } from "../types/map";

/** 向きを区別しない通路のキー */
export const edgeKey = (a: PointId, b: PointId) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** エッジのキー */
export const keyOfEdge = (edge: Edge) => edgeKey(edge.pointA, edge.pointB);
