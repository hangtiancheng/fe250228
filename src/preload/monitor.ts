import type { MonitorAction, MonitorSnapshot } from "@shared/types";
import { ipcChannels } from "@shared/types";
import { ipcRenderer } from "electron";

// Ports stay in the isolated world. React may mount before or after delivery.
let port: MessagePort | undefined;
type PortListener = (channel: MessagePort | undefined) => void;
let onPort: PortListener | undefined;

ipcRenderer.on(ipcChannels.monitorPort, (event) => {
  if (port) {
    port.onmessage = null;
    port.close();
  }
  const [channel] = event.ports;
  port = channel;
  channel.addEventListener("close", () => {
    if (port === channel) {
      port = undefined;
      onPort?.(undefined);
    }
  });
  onPort?.(channel);
});

window.addEventListener("pagehide", () => port?.close());

function subscribe(attach: PortListener): () => void {
  onPort = attach;
  if (port) {
    attach(port);
  }
  return () => {
    if (onPort !== attach) {
      return;
    }
    onPort = undefined;
    if (port) {
      port.onmessage = null;
    }
  };
}

export const editorMonitorApi = {
  async openMonitor() {
    await ipcRenderer.invoke(ipcChannels.openMonitor);
  },
  publishMonitor(snapshot: MonitorSnapshot) {
    port?.postMessage(snapshot);
  },
  subscribeMonitor(
    callback: (command: MonitorAction | "sync" | "disconnect") => void,
  ) {
    return subscribe((channel) => {
      if (!channel) {
        callback("disconnect");
        return;
      }
      channel.onmessage = ({ data }: MessageEvent<unknown>) => {
        if (data === "start" || data === "stop" || data === "settings") {
          callback(data);
        }
      };
      callback("sync");
    });
  },
};

export const monitorApi = {
  showTranscoder() {
    ipcRenderer.send(ipcChannels.showTranscoder);
  },
  send(action: MonitorAction) {
    port?.postMessage(action);
  },
  subscribe(callback: (snapshot: MonitorSnapshot | undefined) => void) {
    return subscribe((channel) => {
      if (!channel) {
        callback(undefined);
        return;
      }
      channel.onmessage = ({ data }: MessageEvent<MonitorSnapshot>) => {
        callback(data);
      };
    });
  },
};
