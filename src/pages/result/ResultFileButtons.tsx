import type { ChangeEvent } from "react";

const BUTTON = "cursor-pointer rounded border border-slate-500 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50";

interface Props {
  /** なければ、ダウンロードのボタンを出さない */
  onDownload: (() => void) | null;
  onOpen: (file: File) => void;
}

/** 結果ファイルをダウンロードするボタンと、開くボタン */
export function ResultFileButtons({ onDownload, onOpen }: Props) {
  /** 選んだファイルを渡す。同じファイルをもう一度選べるよう、入力欄は空に戻す */
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onOpen(file);
    e.target.value = "";
  };
  return (
    <div className="flex flex-wrap gap-2">
      {onDownload && <button type="button" onClick={onDownload} className={BUTTON}>結果をダウンロード</button>}
      <label className={`${BUTTON} focus-within:outline-2 focus-within:outline-blue-700`}>
        結果ファイルを開く
        <input type="file" accept=".json,application/json" onChange={pick} className="sr-only" />
      </label>
    </div>
  );
}
