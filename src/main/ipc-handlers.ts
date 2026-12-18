import { basename } from "node:path";

import type { ConvertSettings, VideoFile, VideoItem } from "@shared/types";
import { ipcChannels, WindowAction } from "@shared/types";
import { type BrowserWindow, dialog, Menu } from "electron";

import FfmpegConverter, { filterVideoPaths } from "./ffmpeg-converter";
import { logger } from "./logger";
import { selectDir } from "./select-directory";

export function registerTranscoderIpc(window: BrowserWindow): void {
  const { webContents } = window;
  const { ipc } = webContents;
  let active: FfmpegConverter | undefined;
  const detach = (): void => {
    active?.detach();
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
    async (event, videoItem: VideoItem, settings: ConvertSettings) => {
      if (event.senderFrame !== webContents.mainFrame) {
        return;
      }
      if (active) {
        throw new Error("A conversion is already running");
      }
      const converter = new FfmpegConverter(webContents, videoItem, settings);
      active = converter;
      try {
        await converter.convert();
      } finally {
        if (active === converter) {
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
    active?.stop();
  });
  ipc.handle(ipcChannels.selectDirectory, (event) => {
    return event.senderFrame === webContents.mainFrame ? selectDir(window) : "";
  });
  ipc.handle(ipcChannels.selectVideos, async (event): Promise<VideoFile[]> => {
    if (event.senderFrame !== webContents.mainFrame) {
      return [];
    }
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
      return [];
    }

    const videoPaths = await filterVideoPaths(filePaths);
    return videoPaths.map((filepath) => ({
      filename: basename(filepath),
      filepath,
    }));
  });
}
