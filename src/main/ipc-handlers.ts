import { realpath, stat } from "node:fs/promises";
import { basename, join } from "node:path";

import { isFrameRate, isResolution } from "@shared/presets";
import type {
  ConversionResult,
  ConvertSettings,
  VideoFile,
} from "@shared/types";
import { ipcChannels, WindowAction } from "@shared/types";
import { type BrowserWindow, app, dialog, Menu } from "electron";

import { convertVideo, filterVideoPaths } from "./ffmpeg-converter";
import { ffmpegBinaryName, ffmpegCachePath } from "./ffmpeg-paths.ts";
import { logger } from "./logger";
import { selectDir } from "./select-directory";

// Electron may finish quitting before FFmpeg has closed its file handles.
const conversions = new Set<Promise<string>>();
app.on("will-quit", (event) => {
  if (conversions.size) {
    event.preventDefault();
    void Promise.allSettled([...conversions]).then(() => {
      app.quit();
    });
  }
});

export function registerTranscoderIpc(window: BrowserWindow): void {
  const { webContents } = window;
  const { ipc } = webContents;
  const directory = app.isPackaged
    ? join(process.resourcesPath, "app.asar.unpacked", "ffmpeg")
    : ffmpegCachePath(app.getAppPath(), process.platform, process.arch);
  const tools = {
    ffmpeg: join(directory, ffmpegBinaryName("ffmpeg", process.platform)),
    ffprobe: join(directory, ffmpegBinaryName("ffprobe", process.platform)),
  };
  let active: AbortController | undefined;
  let documentController = new AbortController();
  const inputs = new Set<string>();
  let selectedDir = "";
  async function accept(paths: string[], signal: AbortSignal) {
    const files = await filterVideoPaths(tools.ffprobe, paths, signal);
    signal.throwIfAborted();
    for (const file of files) {
      inputs.add(file);
    }
    return files.map((filepath) => ({
      filepath,
      filename: basename(filepath),
    }));
  }
  const detach = (): void => {
    documentController.abort();
    documentController = new AbortController();
    inputs.clear();
    selectedDir = "";
    active?.abort();
    active = undefined;
  };
  webContents.on("did-start-navigation", (event) => {
    if (event.isMainFrame && !event.isSameDocument) {
      detach();
    }
  });
  webContents.on("render-process-gone", detach);
  webContents.once("destroyed", detach);

  ipc.on(ipcChannels.showAppMenu, (event, x: number, y: number) => {
    if (
      process.platform === "darwin" ||
      event.senderFrame !== webContents.mainFrame ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      y < 0
    ) {
      return;
    }
    const zoom = webContents.getZoomFactor();
    const [width, height] = window.getContentSize();
    const left = Math.round(x * zoom);
    const top = Math.round(y * zoom);
    if (left <= width && top <= height) {
      Menu.getApplicationMenu()?.popup({ window, x: left, y: top });
    }
  });
  ipc.handle(ipcChannels.controlWindow, (event, action: WindowAction) => {
    if (event.senderFrame !== webContents.mainFrame) {
      return;
    }
    if (action === WindowAction.Minimize) {
      window.minimize();
    } else if (action === WindowAction.Close) {
      window.close();
    }
  });
  ipc.handle(
    ipcChannels.startConversion,
    async (
      event,
      filepath: string,
      settings: ConvertSettings,
    ): Promise<ConversionResult> => {
      if (
        event.senderFrame !== webContents.mainFrame ||
        !inputs.has(filepath) ||
        (settings?.outputDir !== undefined &&
          typeof settings.outputDir !== "string") ||
        !isResolution(settings?.size) ||
        !isFrameRate(settings.frame) ||
        active
      ) {
        return "failed";
      }
      const controller = new AbortController();
      active = controller;
      const { signal } = controller;
      try {
        const outputDir = settings.outputDir || app.getPath("downloads");
        if (
          (settings.outputDir && settings.outputDir !== selectedDir) ||
          !(await stat(outputDir).catch(() => undefined))?.isDirectory() ||
          (settings.outputDir && (await realpath(outputDir)) !== selectedDir)
        ) {
          return "invalid-directory";
        }
        if ((await realpath(filepath)) !== filepath) {
          return "failed";
        }
        const job = convertVideo(
          tools,
          filepath,
          settings,
          outputDir,
          signal,
          (percent) => {
            if (!signal.aborted && !webContents.isDestroyed()) {
              webContents.send(ipcChannels.conversionStatus, filepath, percent);
            }
          },
        );
        conversions.add(job);
        try {
          await job;
        } finally {
          conversions.delete(job);
        }
        return "done";
      } catch (err) {
        if (signal.aborted) {
          return "cancelled";
        }
        logger.error({ err }, "Video conversion failed");
        return "failed";
      } finally {
        if (active === controller) {
          active = undefined;
        }
      }
    },
  );
  ipc.on(ipcChannels.stopConversion, (event) => {
    if (event.senderFrame !== webContents.mainFrame) {
      return;
    }
    logger.debug(
      { webContentsId: webContents.id },
      "Stop conversion requested",
    );
    active?.abort();
  });
  ipc.handle(ipcChannels.selectDirectory, async (event) => {
    if (event.senderFrame !== webContents.mainFrame) {
      return "";
    }
    const { signal } = documentController;
    const dir = await selectDir(window);
    if (!dir) {
      return "";
    }
    const resolved = await realpath(dir);
    signal.throwIfAborted();
    selectedDir = resolved;
    return resolved;
  });
  ipc.handle(ipcChannels.dropVideos, (event, paths: string[]) => {
    if (event.senderFrame !== webContents.mainFrame || !Array.isArray(paths)) {
      return [];
    }
    return accept(paths, documentController.signal);
  });
  ipc.handle(
    ipcChannels.selectVideos,
    async (event): Promise<VideoFile[] | null> => {
      if (event.senderFrame !== webContents.mainFrame) {
        return [];
      }
      const { signal } = documentController;
      const { canceled, filePaths } = await dialog.showOpenDialog(window, {
        title: "Add Videos",
        properties: ["openFile", "multiSelections"],
        filters: [
          {
            name: "Video Files",
            extensions: [
              "mp4",
              "mkv",
              "mov",
              "webm",
              "avi",
              "m4v",
              "mpeg",
              "mpg",
              "ts",
              "wmv",
              "flv",
              "3gp",
            ],
          },
          { name: "All Files", extensions: ["*"] },
        ],
      });

      if (canceled || filePaths.length === 0) {
        return null;
      }

      return accept(filePaths, signal);
    },
  );
}
