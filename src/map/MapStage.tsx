import type { ReactNode } from "react";

/** 重ね合わせの土台。後に書いたレイヤーほど手前に描かれる */
export function MapStage({ viewBox, label, children }: { viewBox: string; label: string; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <svg viewBox={viewBox} role="img" aria-label={label} className="w-full min-w-[640px] rounded bg-slate-50">
        {children}
      </svg>
    </div>
  );
}
