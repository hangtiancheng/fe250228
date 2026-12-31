import { execFile, spawn } from "node:child_process";
import { constants } from "node:fs";
import { copyFile, link, mkdtemp, realpath, rm, stat } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { promisify } from "node:util";

import type { ConvertSettings } from "../shared/types";

const execFileAsync = promisify(execFile);
const inputOptions = [
  "-protocol_whitelist",
  "file",
  "-format_whitelist",
  "mov,matroska,webm,avi,mpeg,mpegts,mpegvideo,asf,flv,ogg,h264,hevc,ivf,m4v,mxf",
];

export async function filterVideoPaths(
  ffprobe: string,
  filePaths: string[],
  signal: AbortSignal,
): Promise<string[]> {
  const videos = new Set<string>();
  for (const file of filePaths) {
    signal.throwIfAborted();
    if (typeof file !== "string" || !path.isAbsolute(file)) {
      continue;
    }
    try {
      const filepath = await realpath(file);
      if (videos.has(filepath) || !(await stat(filepath)).isFile()) {
        continue;
      }
      const { stdout } = await execFileAsync(
        ffprobe,
        [
          "-v",
          "error",
          ...inputOptions,
          "-select_streams",
          "V:0",
          "-show_entries",
          "stream=codec_type:format_tags=major_brand",
          "-of",
          "default=noprint_wrappers=1",
          "-i",
          filepath,
        ],
        { signal, timeout: 15000, windowsHide: true, killSignal: "SIGKILL" },
      );
      if (
        /^codec_type=video$/m.test(stdout) &&
        !/^TAG:major_brand=(?:avif|avis|heic|heix|hevc|hevx|mif1|msf1)$/im.test(
          stdout,
        )
      ) {
        videos.add(filepath);
      }
    } catch (error) {
      signal.throwIfAborted();
      if (
        error instanceof Error &&
        "syscall" in error &&
        String(error.syscall).startsWith("spawn")
      ) {
        throw error;
      }
    }
  }
  return [...videos];
}

async function probeDuration(
  ffprobe: string,
  filepath: string,
  signal: AbortSignal,
) {
  try {
    const { stdout } = await execFileAsync(
      ffprobe,
      [
        "-v",
        "error",
        ...inputOptions,
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        "-i",
        filepath,
      ],
      { signal, timeout: 15000, windowsHide: true, killSignal: "SIGKILL" },
    );
    const duration = Number(stdout.trim());
    return Number.isFinite(duration) && duration > 0 ? duration : undefined;
  } catch {
    signal.throwIfAborted();
    return undefined;
  }
}

async function transcode(
  filepath: string,
  frame: number,
  onProgress: (percent: number) => void,
  binaryPath: string,
  outputPath: string,
  scale: string,
  duration: number | undefined,
  signal: AbortSignal,
) {
  const child = spawn(
    binaryPath,
    [
      "-hide_banner",
      "-nostdin",
      "-nostats",
      "-loglevel",
      "error",
      "-progress",
      "pipe:1",
      ...inputOptions,
      "-i",
      filepath,
      "-map",
      "0:V:0",
      "-map",
      "0:a:0?",
      "-pix_fmt",
      "yuv420p",
      "-c:v",
      "libx264",
      "-vf",
      scale,
      "-r",
      String(frame),
      "-n",
      outputPath,
    ],
    {
      signal,
      killSignal: "SIGKILL",
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  let stderr = "";
  child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
    stderr = (stderr + chunk).slice(-8192);
  });

  const progress = createInterface({ input: child.stdout });
  progress.on("line", (line) => {
    if (signal.aborted || !duration || !line.startsWith("out_time_us=")) {
      return;
    }
    const seconds = Number(line.slice("out_time_us=".length)) / 1_000_000;
    if (Number.isFinite(seconds)) {
      const percent = Math.max(0, Math.min(100, (seconds / duration) * 100));
      onProgress(percent);
    }
  });

  await new Promise<void>((resolve, reject) => {
    let processError: Error | undefined;
    child.once("error", (error) => {
      processError = error;
    });
    child.once("close", (code, exitSignal) => {
      progress.close();
      if (processError) {
        reject(processError);
      } else if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            stderr.trim() || `FFmpeg exited with ${exitSignal ?? code}`,
          ),
        );
      }
    });
  });
}

export async function convertVideo(
  tools: { ffmpeg: string; ffprobe: string },
  filepath: string,
  { size, frame }: ConvertSettings,
  outputDir: string,
  signal: AbortSignal,
  onProgress: (percent: number) => void,
) {
  signal.throwIfAborted();
  if (!(await stat(filepath)).isFile()) {
    throw new Error("Invalid input file");
  }
  const duration = await probeDuration(tools.ffprobe, filepath, signal);
  signal.throwIfAborted();
  const staging = await mkdtemp(path.join(outputDir, ".transcode-"));
  const partial = path.join(staging, "output.mp4");
  try {
    signal.throwIfAborted();
    await transcode(
      filepath,
      frame,
      onProgress,
      tools.ffmpeg,
      partial,
      `scale=${size.replace("x", ":")}`,
      duration,
      signal,
    );
    signal.throwIfAborted();
    const name = path.parse(filepath).name;
    const destination = path.join(
      outputDir,
      `${name}-${size}-${frame}-${Date.now()}.mp4`,
    );
    // Publish only complete files. Never replace an existing destination.
    try {
      await link(partial, destination);
    } catch (error) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        ["EPERM", "ENOTSUP", "ENOSYS", "EOPNOTSUPP"].includes(
          String(error.code),
        )
      )) {
        throw error;
      }
      await copyFile(partial, destination, constants.COPYFILE_EXCL);
    }
    return destination;
  } finally {
    await rm(staging, { recursive: true, force: true, maxRetries: 3 });
  }
}
