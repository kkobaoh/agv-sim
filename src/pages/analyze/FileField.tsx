interface Props {
  id: string;
  label: string;
  /** 選べるファイルの種類（例：".log,.txt"） */
  accept: string;
  /** 選ばずに進もうとしたときの知らせ */
  error: string | undefined;
  onChange: (file: File | null) => void;
}

/** ファイルを選ぶ欄1つと、その誤りの知らせ */
export function FileField({ id, label, accept, error, onChange }: Props) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <input
        id={id} type="file" accept={accept}
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
        className="mt-1 block w-full rounded border border-slate-400 bg-white text-sm file:mr-3 file:cursor-pointer file:border-0 file:bg-slate-200 file:px-3 file:py-2 aria-invalid:border-red-600"
      />
      {error && <p id={`${id}-error`} className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
