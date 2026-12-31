import { ipcChannels } from "@shared/types";
import type { BrowserWindow, Rectangle } from "electron";
import { MessageChannelMain, screen } from "electron";

function monitorBounds(editor: BrowserWindow): Rectangle {
  const bounds = editor.getBounds();
  const { x, y, width } = bounds;
  const area = screen.getDisplayMatching(bounds).workArea;
  const size = {
    width: Math.min(area.width, 320),
    height: Math.min(area.height, 126),
  };
  const left = x - size.width - 12;
  const right = x + width + 12;
  return {
    ...size,
    x: Math.max(
      area.x,
      Math.min(left >= area.x ? left : right, area.x + area.width - size.width),
    ),
    y: Math.max(area.y, Math.min(y, area.y + area.height - size.height)),
  };
}

export function revealWindow(window: BrowserWindow): void {
  if (window.isMinimized()) {
    window.restore();
  }
  window.show();
  window.focus();
}

export function attachMonitor(
  editor: BrowserWindow,
  create: (bounds: Rectangle) => BrowserWindow,
): void {
  // Independent top-level window so minimizing the editor leaves the monitor visible.
  let monitor: BrowserWindow | undefined;

  function connect(): void {
    if (!monitor || monitor.isDestroyed() || editor.isDestroyed()) {
      return;
    }
    // Both preloads install their port listeners before did-finish-load.
    // Replacing the channel also covers reloads of either window.
    const { port1, port2 } = new MessageChannelMain();
    editor.webContents.postMessage(ipcChannels.monitorPort, null, [port1]);
    monitor.webContents.postMessage(ipcChannels.monitorPort, null, [port2]);
  }

  editor.webContents.on("did-finish-load", connect);
  editor.webContents.ipc.handle(ipcChannels.openMonitor, (event) => {
    if (event.senderFrame !== editor.webContents.mainFrame) {
      return;
    }
    if (monitor && !monitor.isDestroyed()) {
      revealWindow(monitor);
      return;
    }
    const window = create(monitorBounds(editor));
    monitor = window;
    window.webContents.on("did-finish-load", connect);
    window.webContents.ipc.on(ipcChannels.showTranscoder, (event) => {
      if (
        event.senderFrame === window.webContents.mainFrame &&
        !editor.isDestroyed()
      ) {
        revealWindow(editor);
      }
    });
    window.once("closed", () => {
      monitor = undefined;
    });
  });

  editor.once("closed", () => {
    monitor?.destroy();
  });
}
