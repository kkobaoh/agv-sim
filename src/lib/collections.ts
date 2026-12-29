/** 同じキーのものを集める。キーの順は、最初に出た順 */
export function groupBy<T, K>(items: T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/** 合計 */
export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
