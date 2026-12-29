import { useState, type FormEvent } from "react";
import { ErrorMessage } from "../../components/ErrorMessage";
import { useLoadedRun } from "../../hooks/useLoadedRun";
import { parseResultFile } from "../../resultFile/resultFile";
import { Layout } from "../../components/Layout";
import { Panel } from "../../components/Panel";
import { toAgvSpec } from "../../types/simulation";
import { RunResult } from "../result/RunResult";
import { ConfigFieldInput } from "../setup/ConfigFieldInput";
import { DEFAULT_CONFIG, parseConfig, STANDARD_FIELDS, toInput, type ConfigErrors } from "../setup/validateConfig";
import { FileField } from "./FileField";
import { createRunData } from "./createRunData";

const NOT_CHOSEN = "ファイルを選んでください";

/** ログの解析画面。シミュレータを通さず、手元のログとマップを解析するか、保存した結果ファイルを開く */
export function AnalyzePage() {
  const [logFile, setLogFile] = useState<File | null>(null);
  const [mapFile, setMapFile] = useState<File | null>(null);
  const [input, setInput] = useState(() => toInput(DEFAULT_CONFIG));
  const [errors, setErrors] = useState<ConfigErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const { data, error, load } = useLoadedRun();

  /** 入力を確かめて、解析する */
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseConfig(input);
    setErrors(parsed.errors);
    setSubmitted(true);
    if (!parsed.config || !logFile || !mapFile) return;
    const spec = toAgvSpec(parsed.config);
    void load(async () => createRunData(await logFile.text(), await mapFile.text(), spec));
  };

  /** 前にダウンロードした結果ファイルを開く */
  const openResultFile = (file: File | null) => {
    if (file) void load(async () => parseResultFile(await file.text()));
  };

  return (
    <Layout title="ログの解析">
      <form onSubmit={submit} noValidate className="max-w-2xl space-y-4">
        <Panel title="ファイル">
          <div className="grid gap-4 sm:grid-cols-2">
            <FileField
              id="logFile" label="ログファイル（.log）" accept=".log,.txt,text/plain"
              error={submitted && !logFile ? NOT_CHOSEN : undefined} onChange={setLogFile}
            />
            <FileField
              id="mapFile" label="マップファイル（.json）" accept=".json,application/json"
              error={submitted && !mapFile ? NOT_CHOSEN : undefined} onChange={setMapFile}
            />
          </div>
        </Panel>
        <Panel title="AGVの性能（標準時間の計算に使用）">
          <div className="grid gap-4 sm:grid-cols-3">
            {STANDARD_FIELDS.map((f) => (
              <ConfigFieldInput
                key={f.key} field={f} value={input[f.key]} error={errors[f.key]}
                onChange={(value) => setInput({ ...input, [f.key]: value })}
              />
            ))}
          </div>
        </Panel>
        <button type="submit" className="w-full rounded bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 sm:w-auto">
          解析する
        </button>
        <Panel title="保存した結果を開く">
          <FileField
            id="resultFile" label="結果ファイル（.json）" accept=".json,application/json"
            error={undefined} onChange={openResultFile}
          />
        </Panel>
        {error && <ErrorMessage message={error} />}
      </form>
      {data && <RunResult data={data} source="ファイルから表示" />}
    </Layout>
  );
}
