import { defineConfig } from "vite";

import { alias } from "./vite.shared.ts";

export default defineConfig(({ command }) => ({
  define:
    command === "build"
      ? {
          MAIN_WINDOW_VITE_DEV_SERVER_URL: "undefined",
          MAIN_WINDOW_VITE_NAME: JSON.stringify("main_window"),
        }
      : {},
  resolve: { alias },
  build: {
    target: "node24",
    outDir: ".vite/build",
    emptyOutDir: false,
    copyPublicDir: false,
    lib: { entry: "src/main/index.ts", formats: ["cjs"] },
    sourcemap: command === "serve",
    rolldownOptions: {
      external: [/^node:/, "electron", "pino"],
      output: { entryFileNames: "main.cjs" },
    },
  },
}));
