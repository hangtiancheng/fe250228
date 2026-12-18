import { defineConfig } from "vite";

import { alias } from "./vite.shared.ts";

export default defineConfig(({ command }) => ({
  resolve: { alias },
  build: {
    target: "node24",
    outDir: ".vite/build",
    emptyOutDir: false,
    copyPublicDir: false,
    sourcemap: command === "serve",
    rolldownOptions: {
      input: "src/preload/index.ts",
      external: ["electron"],
      output: {
        format: "cjs",
        codeSplitting: false,
        entryFileNames: "preload.cjs",
      },
    },
  },
}));
