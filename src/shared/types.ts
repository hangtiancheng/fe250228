export type VideoState = "pending" | "convert" | "done" | "error";

export interface ConvertSettings {
  size: string;
  frame: number;
  outputDir?: string;
}

export interface VideoFile {
  filename: string;
  filepath: string;
}

export interface VideoItem extends VideoFile {
  progress: number;
  state: VideoState;
}

export interface ErrorReplyVal {
  code: 0x0 | 0x1;
  detail?: string;
}

export const ipcChannels = {
  appCommand: "app:command",
  showAppMenu: "app:show-menu",
  controlWindow: "window:control",
  selectDirectory: "dialog:select-directory",
  selectVideos: "dialog:select-videos",
  startConversion: "conversion:start",
  stopConversion: "conversion:stop",
  conversionStatus: "conversion:status",
} as const;

export type IpcChannel = (typeof ipcChannels)[keyof typeof ipcChannels];

export enum WindowAction {
  Minimize = "minimize",
  Close = "close",
}
