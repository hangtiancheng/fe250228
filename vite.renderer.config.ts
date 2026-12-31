import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { alias } from "./vite.shared.ts";

export default defineConfig(({ command }) => {
  const nonce = randomBytes(16).toString("base64");
  return {
    base: "./",
    root: fileURLToPath(new URL("./src/renderer", import.meta.url)),
    build: {
      emptyOutDir: true,
      outDir: fileURLToPath(
        new URL("./.vite/renderer/main_window", import.meta.url),
      ),
    },
    resolve: { alias },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "renderer-dev-csp",
        apply: "serve",
        transformIndexHtml: (html) =>
          html.replace(
            "script-src 'self';",
            `script-src 'self' 'nonce-${nonce}'; connect-src 'self' ws://127.0.0.1:*;`,
          ),
      },
    ],
    server: { host: "127.0.0.1" },
    html: command === "serve" ? { cspNonce: nonce } : undefined,
  };
});
