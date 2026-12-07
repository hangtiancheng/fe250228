#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

import pino from "pino";
import pretty from "pino-pretty";

const logger = pino(
  pretty({
    destination: 2,
    sync: true,
    colorize: process.stderr.isTTY ?? false,
    translateTime: "SYS:standard",
    ignore: "pid,hostname",
  }),
);

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
const manifestPath = require.resolve("@electron-forge/cli/package.json");
const forge = resolve(
  dirname(manifestPath),
  require(manifestPath).bin["electron-forge"],
);
const platforms = new Map([
  ["win", "win32"],
  ["mac", "darwin"],
  ["linux", "linux"],
]);
const [target, ...extraArgs] = process.argv.slice(2);
const platform = platforms.get(target);

if (extraArgs.length || (target && platform !== process.platform)) {
  logger.error(
    "Usage: pnpm release [win|mac|linux]. Run each release on its target OS.",
  );
  process.exit(1);
}

if (target) {
  try {
    loadEnvFile(resolve(root, ".env"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
  if (!process.env.GITHUB_TOKEN && !process.env.GH_TOKEN) {
    logger.error("Set GITHUB_TOKEN or GH_TOKEN to publish to GitHub Releases.");
    process.exit(1);
  }
}

const args = target ? ["release", `--platform=${platform}`] : ["package"];
const result = spawnSync(process.execPath, [forge, ...args], {
  cwd: root,
  stdio: "inherit",
});
if (result.error) {
  throw result.error;
}
process.exitCode = result.status ?? 1;
