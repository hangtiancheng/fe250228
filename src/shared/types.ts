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

export type MonitorAction = "start" | "stop" | "settings";

export interface MonitorSnapshot {
  filename: string;
  progress: number;
  state: VideoState | "empty";
  total: number;
  completed: number;
  action: MonitorAction | null;
}

export const monitorArgument = "--queue-monitor";

export const ipcChannels = {
  openMonitor: "monitor:open",
  monitorPort: "monitor:port",
  showTranscoder: "monitor:show-transcoder",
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
