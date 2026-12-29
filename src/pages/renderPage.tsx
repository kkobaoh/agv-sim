import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";

/** HTMLの #root に、画面を出す。各画面の main.tsx から呼ぶ */
export function renderPage(page: ReactNode): void {
  createRoot(document.getElementById("root")!).render(<StrictMode>{page}</StrictMode>);
}
