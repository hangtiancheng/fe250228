import type { AppCommand } from "@shared/app-commands";
import type {
  ConvertSettings,
  MonitorAction,
  MonitorSnapshot,
  VideoFile,
  ConversionResult,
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
        filepath: string,
        settings: ConvertSettings,
      ) => Promise<ConversionResult>;
      selectDir: () => Promise<string>;
      selectVideos: () => Promise<VideoFile[] | null>;
      dropVideos: (files: File[]) => Promise<VideoFile[]>;
      subscribeMain: (
        callback: (filepath: string, percent: number) => void,
      ) => () => void;
      stop: () => void;
    };
  }
}
