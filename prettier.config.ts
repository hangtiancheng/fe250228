import type { Config } from "prettier";

export default {
  tailwindStylesheet: "./src/renderer/src/assets/main.css",
  plugins: ["prettier-plugin-tailwindcss"],
} satisfies Config;
