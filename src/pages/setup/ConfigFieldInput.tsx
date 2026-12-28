import type { ConfigField } from "./validateConfig";

interface Props {
  field: ConfigField;
  value: string;
  error: string | undefined;
  onChange: (value: string) => void;
}

/** 設定の入力欄1つと、その誤りの知らせ */
export function ConfigFieldInput({ field, value, error, onChange }: Props) {
  const { key, label, unit } = field;
  return (
    <div>
      <label htmlFor={key} className="text-sm font-medium">{label}</label>
      <div className="mt-1 flex items-center gap-2">
        <input
          id={key} inputMode="decimal" value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error} aria-describedby={error ? `${key}-error` : undefined}
          className="w-28 rounded border border-slate-400 bg-white px-3 py-2 text-right text-base aria-invalid:border-red-600"
        />
        <span className="text-sm text-slate-600">{unit}</span>
      </div>
      {error && <p id={`${key}-error`} className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
