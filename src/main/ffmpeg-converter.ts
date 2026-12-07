import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { promisify } from "node:util";

import type { ConvertSettings, ErrorReplyVal, VideoItem } from "@shared/types";
import { ipcChannels } from "@shared/types";
import type { IpcMainInvokeEvent } from "electron";
import { app, BrowserWindow } from "electron";

import type { FfmpegTool } from "./ffmpeg-paths.mts";
import { ffmpegBinaryName, ffmpegCachePath } from "./ffmpeg-paths.mts";
import { logger } from "./logger";

const execFileAsync = promisify(execFile);

function binaryPath(tool: FfmpegTool) {
  const directory = app.isPackaged
    ? path.join(process.resourcesPath, "app.asar.unpacked", "ffmpeg")
    : ffmpegCachePath(app.getAppPath(), process.platform, process.arch);
  const executable = path.join(
    directory,
    ffmpegBinaryName(tool, process.platform),
  );
  if (!existsSync(executable)) {
    throw new Error(`Missing bundled executable: ${executable}`);
  }
  return executable;
}

export async function filterVideoPaths(filePaths: string[]): Promise<string[]> {
  const ffprobe = binaryPath("ffprobe");
  const videoPaths: string[] = [];

  for (const filepath of filePaths) {
    try {
      const { stdout } = await execFileAsync(
        ffprobe,
        [
          "-v",
          "error",
          "-protocol_whitelist",
          "file",
          // Uppercase V excludes attached pictures and cover art.
          "-select_streams",
          "V:0",
          "-show_entries",
          "stream=codec_type:format=format_name:format_tags=major_brand",
          "-of",
          "default=noprint_wrappers=1",
          "-i",
          filepath,
        ],
        { timeout: 15_000, windowsHide: true, killSignal: "SIGKILL" },
      );
      const entries = stdout.split(/\r?\n/);
      const isImage = entries.some(
        (entry) =>
          /^format_name=(?:apng|gif|ico|image2(?:pipe)?|jpegxl_anim|\w+_pipe)$/.test(
            entry,
          ) ||
          /^TAG:major_brand=(?:avif|avis|heic|heix|hevc|hevx|mif1|msf1)$/.test(
            entry,
          ),
      );
      if (!isImage && entries.includes("codec_type=video")) {
        videoPaths.push(filepath);
      }
    } catch {
      // A failed probe should not discard other files in the selection.
    }
  }

  return videoPaths;
}

export default class FfmpegConverter {
  private readonly window: BrowserWindow | null;
  private controller?: AbortController;

  constructor(
    event: IpcMainInvokeEvent,
    private videoItem: VideoItem,
    private settings: ConvertSettings,
  ) {
    this.window = BrowserWindow.fromWebContents(event.sender);
  }

  private async probeDuration(binaryPath: string, signal: AbortSignal) {
    try {
      const { stdout } = await execFileAsync(
        binaryPath,
        [
          "-v",
          "error",
          "-show_entries",
          "format=duration",
          "-of",
          "csv=p=0",
          "-i",
          this.videoItem.filepath,
        ],
        { signal, windowsHide: true, killSignal: "SIGKILL" },
      );
      const duration = Number(stdout.trim());
      return Number.isFinite(duration) && duration > 0 ? duration : undefined;
    } catch {
      signal.throwIfAborted();
      // Some inputs have no usable duration but can still be transcoded.
      return undefined;
    }
  }

  private async transcode(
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
        "-i",
        this.videoItem.filepath,
        "-c:v",
        "libx264",
        "-vf",
        scale,
        "-r",
        String(this.settings.frame),
        "-y",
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
      if (Number.isFinite(seconds) && !this.window?.isDestroyed()) {
        const percent = Math.max(0, Math.min(100, (seconds / duration) * 100));
        this.window?.webContents.send(
          ipcChannels.conversionStatus,
          "convert",
          percent,
        );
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

  async convert() {
    const { size, frame, outputDir } = this.settings;
    if (!outputDir || !existsSync(outputDir)) {
      this.window?.webContents.send(ipcChannels.conversionStatus, "error", {
        code: 0x0,
        detail: app.getPath("downloads"),
      } satisfies ErrorReplyVal);
      return;
    }

    this.controller = new AbortController();
    const { signal } = this.controller;
    let outputPath: string | undefined;
    try {
      if (
        !/^[1-9]\d*x[1-9]\d*$/.test(size) ||
        !Number.isFinite(frame) ||
        frame <= 0
      ) {
        throw new Error("Invalid conversion size or frame rate");
      }
      // Match the previous size API, which rounded each dimension to an even number.
      const dimensions = size
        .split("x")
        .map((value) => Math.round(Number(value) / 2) * 2);
      const ffmpeg = binaryPath("ffmpeg");
      const ffprobe = binaryPath("ffprobe");
      const duration = await this.probeDuration(ffprobe, signal);
      signal.throwIfAborted();

      const { name } = path.parse(this.videoItem.filename);
      outputPath = path.join(
        outputDir,
        `${name}-${size}-${frame}-${Date.now()}.mp4`,
      );
      await this.transcode(
        ffmpeg,
        outputPath,
        `scale=${dimensions.join(":")}`,
        duration,
        signal,
      );
      signal.throwIfAborted();
    } catch (err) {
      if (!signal.aborted) {
        logger.error({ err }, "Video conversion failed");
      }
      if (outputPath) {
        await rm(outputPath, { force: true }).catch((err: unknown) => {
          logger.error({ err }, "Could not remove incomplete output");
        });
      }
      if (!this.window?.isDestroyed()) {
        this.window?.webContents.send(ipcChannels.conversionStatus, "error", {
          code: 0x1,
        } satisfies ErrorReplyVal);
      }
      return;
    } finally {
      this.controller = undefined;
    }

    if (!this.window?.isDestroyed()) {
      this.window?.webContents.send(
        ipcChannels.conversionStatus,
        "done",
        this.videoItem.filepath,
      );
    }
  }

  stop() {
    this.controller?.abort();
  }
}
