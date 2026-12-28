import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  appType: "mpa",
  base: "./", // IISの仮想ディレクトリ配下でも動くように相対パスにする
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: { index: "index.html", progress: "progress.html", result: "result.html" },
    },
  },
  test: { environment: "jsdom" },
});
