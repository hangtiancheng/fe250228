import { defineConfig } from "vite";

import { alias } from "./vite.shared.ts";

export default defineConfig(({ command }) => ({
  resolve: { alias },
  build: {
    sourcemap: command === "serve",
    rolldownOptions: {
      external: ["pino"],
      output: { entryFileNames: "main.cjs" },
    },
  },
}));
