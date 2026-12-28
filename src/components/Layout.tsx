import type { ReactNode } from "react";
import { analyzeUrl, openResultUrl, setupUrl } from "../lib/urls";

/** 全画面に共通の、上の帯と見出し */
export function Layout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="bg-slate-800 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <span className="font-bold">AGVシミュレータ</span>
          <nav className="flex gap-4 text-sm">
            <a href={analyzeUrl()} className="underline underline-offset-4">ログを解析する</a>
            <a href={openResultUrl()} className="underline underline-offset-4">保存した結果を開く</a>
            <a href={setupUrl()} className="underline underline-offset-4">シミュレーションする</a>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <h1 className="text-xl font-bold">{title}</h1>
        {children}
      </main>
    </div>
  );
}
