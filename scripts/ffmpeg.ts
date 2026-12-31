import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { constants, createReadStream, createWriteStream } from "node:fs";
import {
  access,
  chmod,
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import {
  ffmpegBinaryName,
  ffmpegCachePath,
  ffmpegPlatform,
  ffmpegTools,
  ffmpegVersion,
} from "../src/main/ffmpeg-paths.ts";

import sourceManifest from "./ffmpeg-sources.json" with { type: "json" };

interface FfmpegSource {
  sourceCode?: string;
  archives: {
    url: string;
    sha256: string;
    files: { path: string; sha256: string }[];
  }[];
}

const sources: Partial<Record<string, FfmpegSource>> = sourceManifest;
const root = fileURLToPath(new URL("..", import.meta.url));
const execFileAsync = promisify(execFile);
const licenseName = "COPYING.GPLv3";
const licenseUrl = `https://raw.githubusercontent.com/FFmpeg/FFmpeg/n${ffmpegVersion}/${licenseName}`;

const licenseDigest =
  "8ceb4b9ee5adedde47b31e975c1d90c73ad27b6b165a1dcd80c7c545eb65b903";

async function isUsableFile(
  file: string,
  digest: string,
  mode = constants.F_OK,
) {
  try {
    const info = await lstat(file);
    if (!info.isFile() || info.size === 0) {
      return false;
    }
    await access(file, mode);
    const hash = createHash("sha256");
    await pipeline(createReadStream(file), hash);
    return hash.digest("hex") === digest;
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error.code === "ENOENT" || error.code === "EACCES")
    ) {
      return false;
    }
    throw error;
  }
}

async function download(url: string, destination: string, digest: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(300_000),
      });
      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`);
      }
      await pipeline(response.body, createWriteStream(destination));
      if (!(await isUsableFile(destination, digest))) {
        throw new Error("SHA-256 mismatch");
      }
      return;
    } catch (cause) {
      if (attempt === 3) {
        throw new Error(`Could not download ${url}`, { cause });
      }
      await setTimeout(attempt * 500);
    }
  }
}

export async function prepareFfmpeg(
  platform: string = process.platform,
  arch: string = process.arch,
) {
  const key = ffmpegPlatform(platform, arch);
  const source = sources[key];
  if (!source) {
    throw new Error(`No FFmpeg build configured for ${platform}-${arch}`);
  }

  const directory = ffmpegCachePath(root, platform, arch);
  await mkdir(directory, { recursive: true });
  for (const archive of source.archives) {
    const entries = archive.files;
    const mode = process.platform === "win32" ? constants.F_OK : constants.X_OK;
    const ready = await Promise.all(
      entries.map(({ path: entry, sha256 }) =>
        isUsableFile(join(directory, basename(entry)), sha256, mode),
      ),
    );
    if (ready.every(Boolean)) {
      continue;
    }

    const staging = await mkdtemp(join(directory, ".extract-"));
    try {
      const archivePath = join(staging, "download");
      await download(archive.url, archivePath, archive.sha256);
      await execFileAsync(
        "tar",
        [
          "-xf",
          archivePath,
          "-C",
          staging,
          ...entries.map((file) => file.path),
        ],
        {
          windowsHide: true,
        },
      );
      for (const { path: entry, sha256 } of entries) {
        const binary = join(staging, entry);
        if (!(await isUsableFile(binary, sha256))) {
          throw new Error(`Missing or invalid file ${entry} in ${archive.url}`);
        }
        await chmod(binary, 0o755);
        await rename(binary, join(directory, basename(entry)));
      }
    } finally {
      await rm(staging, { recursive: true, force: true });
    }
  }

  if (!(await isUsableFile(join(directory, licenseName), licenseDigest))) {
    const staging = await mkdtemp(join(directory, ".license-"));
    try {
      const file = join(staging, licenseName);
      await download(licenseUrl, file, licenseDigest);
      if (!(await isUsableFile(file, licenseDigest))) {
        throw new Error(`Missing or empty license from ${licenseUrl}`);
      }
      await rename(file, join(directory, licenseName));
    } finally {
      await rm(staging, { recursive: true, force: true });
    }
  }

  return { directory, source };
}

export async function bundleFfmpeg(
  destination: string,
  platform: string,
  arch: string,
) {
  const { directory, source } = await prepareFfmpeg(platform, arch);
  const notice = [
    `FFmpeg / FFprobe ${ffmpegVersion} (GPL-3.0-or-later)`,
    `FFmpeg source: ${source.sourceCode ?? `https://ffmpeg.org/releases/ffmpeg-${ffmpegVersion}.tar.xz`}`,
    ...source.archives.map(({ url }) => `Binary distribution: ${url}`),
  ].join("\n");

  await mkdir(destination, { recursive: true });
  const files = [
    licenseName,
    ...ffmpegTools.map((tool) => ffmpegBinaryName(tool, platform)),
  ];
  await Promise.all(
    files.map((file) =>
      copyFile(join(directory, file), join(destination, file)),
    ),
  );
  await writeFile(join(destination, "NOTICE.txt"), notice + "\n");
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await prepareFfmpeg();
}
