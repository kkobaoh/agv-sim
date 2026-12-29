import { ErrorMessage } from "../../components/ErrorMessage";
import { Layout } from "../../components/Layout";
import { useRunData } from "../../hooks/useRunData";
import { getRunId } from "../../lib/urls";
import { RunResult } from "./RunResult";

/** シミュレーションの結果画面 */
export function ResultPage() {
  const { data, error } = useRunData(getRunId());
  return (
    <Layout title="シミュレーション結果">
      {error && <ErrorMessage message={error} />}
      {!data && !error && <p>読み込んでいます…</p>}
      {data && <RunResult data={data} source={null} />}
    </Layout>
  );
}
