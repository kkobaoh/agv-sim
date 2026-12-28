import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { stubApi } from "./dev/stubApi";

export default defineConfig(({ mode }) => ({
  appType: "mpa",
  base: "./", // IISの仮想ディレクトリ配下でも動くように相対パスにする
  plugins: [react(), tailwindcss(), mode === "api" && stubApi()],
  build: {
    rollupOptions: {
      input: { index: "index.html", setup: "setup.html", progress: "progress.html", result: "result.html" },
    },
  },
  test: { environment: "jsdom" },
}));
