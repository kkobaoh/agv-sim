import { useState, type FormEvent } from "react";
import { simulatorApi } from "../../api";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Layout } from "../../components/Layout";
import { Panel } from "../../components/Panel";
import { ConfigFieldInput } from "./ConfigFieldInput";
import { progressUrl } from "../../lib/urls";
import type { SimulationConfig } from "../../types/simulation";
import {
  BASIC_FIELDS, DEFAULT_CONFIG, parseConfig, STANDARD_FIELDS, toInput,
  type ConfigErrors, type ConfigField,
} from "./validateConfig";

interface Props {
  start?: (config: SimulationConfig) => Promise<{ runId: string }>;
  onStarted?: (runId: string) => void;
}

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

  /** 入力欄1つ */
  const renderField = (f: ConfigField) => (
    <ConfigFieldInput
      key={f.key} field={f} value={input[f.key]} error={errors[f.key]}
      onChange={(value) => setInput({ ...input, [f.key]: value })}
    />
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
