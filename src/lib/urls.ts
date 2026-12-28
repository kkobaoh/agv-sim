/** シミュレーションの設定画面のURL */
export const setupUrl = () => "./setup.html";
/** ログの解析画面のURL。最初に開く画面 */
export const analyzeUrl = () => "./index.html";
/** 進捗画面のURL */
export const progressUrl = (runId: string) => `./progress.html?runId=${encodeURIComponent(runId)}`;
/** 結果ファイルを開くための、実行IDのない結果画面のURL */
export const openResultUrl = () => "./result.html";
/** 結果画面のURL */
export const resultUrl = (runId: string) => `./result.html?runId=${encodeURIComponent(runId)}`;
/** 今のURLから実行IDを読む。なければnull */
export const getRunId = (search = location.search) => new URLSearchParams(search).get("runId");
