import { useState, type FormEvent } from "react";
import { simulatorApi } from "../../api";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Layout } from "../../components/Layout";
import { Panel } from "../../components/Panel";
import { progressUrl } from "../../lib/urls";
import type { SimulationConfig } from "../../types/simulation";
import {
  BASIC_FIELDS, DEFAULT_CONFIG, parseConfig, STANDARD_FIELDS,
  type ConfigErrors, type ConfigField, type ConfigInput,
} from "./validateConfig";

interface Props {
  start?: (config: SimulationConfig) => Promise<{ runId: string }>;
  onStarted?: (runId: string) => void;
}

/** 設定の数値を、入力欄の文字にする */
const toInput = (config: SimulationConfig) =>
  Object.fromEntries(Object.entries(config).map(([k, v]) => [k, String(v)])) as ConfigInput;

/** 設定画面。開始できたら進捗画面へ移る */
export function SetupPage({
  start = simulatorApi.start,
  onStarted = (runId) => location.assign(progressUrl(runId)),
}: Props) {
  const [input, setInput] = useState(() => toInput(DEFAULT_CONFIG));
  const [errors, setErrors] = useState<ConfigErrors>({});
  const [startError, setStartError] = useState(false);
  const [starting, setStarting] = useState(false);

  /** 入力を確かめて、シミュレーションを開始する */
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseConfig(input);
    setErrors(parsed.errors);
    if (!parsed.config) return;
    setStarting(true);
    setStartError(false);
    try {
      onStarted((await start(parsed.config)).runId);
    } catch {
      setStartError(true);
      setStarting(false);
    }
  };

  /** 入力欄1つと、その誤りの知らせ */
  const renderField = (f: ConfigField) => (
    <div key={f.key}>
      <label htmlFor={f.key} className="text-sm font-medium">{f.label}</label>
      <div className="mt-1 flex items-center gap-2">
        <input
          id={f.key} inputMode="decimal" value={input[f.key]}
          onChange={(e) => setInput({ ...input, [f.key]: e.target.value })}
          aria-invalid={!!errors[f.key]} aria-describedby={errors[f.key] ? `${f.key}-error` : undefined}
          className="w-28 rounded border border-slate-400 bg-white px-3 py-2 text-right text-base aria-invalid:border-red-600"
        />
        <span className="text-sm text-slate-600">{f.unit}</span>
      </div>
      {errors[f.key] && <p id={`${f.key}-error`} className="mt-1 text-sm text-red-700">{errors[f.key]}</p>}
    </div>
  );

  return (
    <Layout title="シミュレーション設定">
      <form onSubmit={submit} noValidate className="max-w-2xl space-y-4">
        <Panel title="台数と時間"><div className="grid gap-4 sm:grid-cols-3">{BASIC_FIELDS.map(renderField)}</div></Panel>
        <Panel title="AGVの性能（標準時間の計算にも使用）">
          <div className="grid gap-4 sm:grid-cols-3">{STANDARD_FIELDS.map(renderField)}</div>
        </Panel>
        {startError && <ErrorMessage message="開始できませんでした。時間をおいて、もう一度お試しください。" />}
        <button
          type="submit" disabled={starting}
          className="w-full rounded bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 disabled:opacity-50 sm:w-auto"
        >
          {starting ? "開始しています…" : "シミュレーションを開始"}
        </button>
      </form>
    </Layout>
  );
}
