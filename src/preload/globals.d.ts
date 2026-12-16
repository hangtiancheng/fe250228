import type { AppCommand } from "@shared/app-commands";
import type {
  ConvertSettings,
  MonitorAction,
  MonitorSnapshot,
  VideoFile,
  VideoItem,
  VideoState,
} from "@shared/types";

declare global {
  interface Window {
    monitorApi?: {
      showTranscoder: () => void;
      send: (action: MonitorAction) => void;
      subscribe: (
        callback: (snapshot: MonitorSnapshot | undefined) => void,
      ) => () => void;
    };
    electronApi: {
      openMonitor: () => Promise<void>;
      publishMonitor: (snapshot: MonitorSnapshot) => void;
      subscribeMonitor: (
        callback: (command: MonitorAction | "sync" | "disconnect") => void,
      ) => () => void;
      isMac: boolean;
      showApplicationMenu: (x: number, y: number) => void;
      subscribeAppCommand: (
        callback: (command: AppCommand) => void,
      ) => () => void;
      minimizeWindow: () => Promise<void>;
      closeWindow: () => Promise<void>;
      convert: (
        videoItem: VideoItem,
        settings: ConvertSettings,
      ) => Promise<void>;
      selectDir: () => Promise<string>;
      selectVideos: () => Promise<VideoFile[]>;
      getFilePath: (file: File) => string;
      subscribeMain: (
        callback: (type: VideoState, replyVal?: unknown) => void,
      ) => void;
      stop: () => void;
    };
  }
}
