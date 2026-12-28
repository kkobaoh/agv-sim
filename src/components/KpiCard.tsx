interface Props {
  label: string;
  value: string;
  note?: string;
}

/** 数値1つと、その説明を出すカード */
export function KpiCard({ label, value, note }: Props) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    </div>
  );
}
