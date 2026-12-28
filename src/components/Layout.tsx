import type { ReactNode } from "react";
import { setupUrl } from "../lib/urls";

/** 全画面に共通の、上の帯と見出し */
export function Layout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="bg-slate-800 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <span className="font-bold">AGVシミュレータ</span>
          <a href={setupUrl()} className="text-sm underline underline-offset-4">新しく設定する</a>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <h1 className="text-xl font-bold">{title}</h1>
        {children}
      </main>
    </div>
  );
}
