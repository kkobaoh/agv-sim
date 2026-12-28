import type { DrawRect } from "../geometry";

/** パネルの下にある装置 */
export function EquipmentLayer({ bodies }: { bodies: (DrawRect & { id: string })[] }) {
  return (
    <g fill="#bae6fd" stroke="#0369a1" strokeWidth={2}>
      {bodies.map(({ id, ...rect }) => <rect key={id} {...rect} rx={6} />)}
    </g>
  );
}
