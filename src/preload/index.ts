import type { AppCommand } from "@shared/app-commands";
import type {
  ConvertSettings,
  VideoFile,
  VideoItem,
  VideoState,
} from "@shared/types";
import { ipcChannels, monitorArgument, WindowAction } from "@shared/types";
import type { IpcRendererEvent } from "electron";
import { contextBridge, ipcRenderer, webUtils } from "electron";

import { editorMonitorApi, monitorApi } from "./monitor";

// Electron creates the BrowserWindow and starts its renderer process.
// The preload script runs before the page loads and can access privileged APIs
// such as contextBridge and ipcRenderer.

const API_KEY = "electronApi";

const electronApi = {
  ...editorMonitorApi,
  isMac: process.platform === "darwin",
  showApplicationMenu: (x: number, y: number): void => {
    ipcRenderer.send(ipcChannels.showAppMenu, x, y);
  },
  subscribeAppCommand: (
    callback: (command: AppCommand) => void,
  ): (() => void) => {
    const listener = (_event: IpcRendererEvent, command: AppCommand): void => {
      callback(command);
    };
    ipcRenderer.on(ipcChannels.appCommand, listener);
    return () => {
      ipcRenderer.removeListener(ipcChannels.appCommand, listener);
    };
  },
  minimizeWindow: async (): Promise<void> => {
    await ipcRenderer.invoke(ipcChannels.controlWindow, WindowAction.Minimize);
  },
  closeWindow: async (): Promise<void> => {
    await ipcRenderer.invoke(ipcChannels.controlWindow, WindowAction.Close);
  },
  convert: async (
    videoItem: VideoItem,
    settings: ConvertSettings,
  ): Promise<void> => {
    await ipcRenderer.invoke(ipcChannels.startConversion, videoItem, settings);
  },

  selectDir: async (): Promise<string> => {
    const dir: unknown = await ipcRenderer.invoke(ipcChannels.selectDirectory);
    return typeof dir === "string" ? dir : "";
  },
  selectVideos: async (): Promise<VideoFile[]> => {
    const videos: unknown = await ipcRenderer.invoke(ipcChannels.selectVideos);
    if (!Array.isArray(videos)) {
      return [];
    }
    return videos.filter(
      (video: unknown): video is VideoFile =>
        typeof video === "object" &&
        video !== null &&
        "filename" in video &&
        typeof video.filename === "string" &&
        "filepath" in video &&
        typeof video.filepath === "string",
    );
  },
  getFilePath: (file: File): string => {
    return webUtils.getPathForFile(file);
  },
  subscribeMain: (
    callback: (type_: VideoState, replyVal_?: unknown) => void,
  ): void => {
    ipcRenderer.on(
      ipcChannels.conversionStatus,
      (_event: IpcRendererEvent, type: VideoState, replyVal?: unknown) => {
        callback(type, replyVal);
      },
    );
  },

  stop() {
    ipcRenderer.send(ipcChannels.stopConversion);
  },
} satisfies Window[typeof API_KEY];

// preload with contextIsolation enabled
if (process.argv.includes(monitorArgument)) {
  contextBridge.exposeInMainWorld(
    "monitorApi",
    monitorApi satisfies Window["monitorApi"],
  );
} else {
  contextBridge.exposeInMainWorld(API_KEY, electronApi);
}
