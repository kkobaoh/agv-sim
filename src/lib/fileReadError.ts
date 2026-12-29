/** 選んだファイルを読めないときのエラー。message は画面にそのまま出す */
export class FileReadError extends Error {}

/** ファイルの中身をJSONとして読む。fileLabel は、エラーの文に出すファイルの呼び名 */
export function parseJsonFile(text: string, fileLabel: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new FileReadError(`${fileLabel}を読めません（JSONではありません）。`);
  }
}
