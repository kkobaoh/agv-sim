import type { ReactNode } from "react";

/** 見出しの付いた白い枠 */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="mb-3 font-bold">{title}</h2>
      {children}
    </section>
  );
}
