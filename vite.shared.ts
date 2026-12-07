import { fileURLToPath } from "node:url";

export const alias = {
  "@preload": fileURLToPath(new URL("./src/preload", import.meta.url)),
  "@renderer": fileURLToPath(new URL("./src/renderer/src", import.meta.url)),
  "@shared": fileURLToPath(new URL("./src/shared", import.meta.url)),
};
