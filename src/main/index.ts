import { join } from "node:path";

import { monitorArgument } from "@shared/types";
import type { Rectangle } from "electron";
import { app, shell, BrowserWindow, screen } from "electron";

import {
  installApplicationMenu,
  setCommandWindow,
  watchAlwaysOnTop,
} from "./application-menu";
import { registerTranscoderIpc } from "./ipc-handlers";
import { logger } from "./logger";
import { attachMonitor, revealWindow } from "./monitor";
import { handleSquirrelEvent } from "./squirrel-events";

const isDevelopment = !app.isPackaged;

function watchWindowShortcuts(window: BrowserWindow): void {
  const { webContents } = window;

  webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || input.isComposing) {
      return;
    }

    if (
      isDevelopment &&
      input.code === "F12" &&
      !input.control &&
      !input.meta &&
      !input.alt &&
      !input.shift
    ) {
      event.preventDefault();
      if (input.isAutoRepeat) {
        return;
      }
      if (webContents.isDevToolsOpened()) {
        webContents.closeDevTools();
      } else {
        webContents.openDevTools({ mode: "undocked" });
      }
      return;
    }

    const hasCommandModifier = input.control || input.meta;
    const reloadShortcut = hasCommandModifier && input.code === "KeyR";
    const devToolsShortcut =
      input.code === "KeyI" &&
      ((input.alt && input.meta) || (input.control && input.shift));
    const zoomShortcut =
      hasCommandModifier &&
      (input.code === "Minus" || (input.code === "Equal" && input.shift));

    if (
      zoomShortcut ||
      (!isDevelopment && (reloadShortcut || devToolsShortcut))
    ) {
      event.preventDefault();
    }
  });
}

function createWindow(bounds: Rectangle, monitor = false): BrowserWindow {
  const window = new BrowserWindow({
    ...bounds,
    title: monitor ? "Mini Monitor" : "Video Transcoder",
    // Keep the window hidden until the renderer is ready.
    show: false,
    resizable: false,
    // Use the renderer's custom title bar.
    frame: false,
    backgroundColor: "#f6f2ff",
    alwaysOnTop: true,
    autoHideMenuBar: true,
    ...(process.platform !== "darwin"
      ? {
          icon: join(
            app.getAppPath(),
            process.platform === "win32"
              ? "resources/icon.ico"
              : "resources/icon.png",
          ),
        }
      : {}),
    webPreferences: {
      ...(monitor
        ? { additionalArguments: [monitorArgument], partition: "queue-monitor" }
        : {}),
      preload: join(__dirname, "preload.cjs"),
      // Run the preload script in a separate JavaScript context from the page.
      contextIsolation: true,
      // Restrict the renderer's direct access to operating system resources.
      sandbox: true,
    },
  });
  watchAlwaysOnTop(window);
  window.once("ready-to-show", () => {
    if (!monitor) {
      setCommandWindow(window);
    }
    window.show();
  });
  window.webContents.on("will-navigate", (event) => {
    if (event.url !== window.webContents.getURL()) {
      event.preventDefault();
    }
  });
  window.webContents.setWindowOpenHandler((details) => {
    if (/^https?:\/\//iu.test(details.url)) {
      void shell.openExternal(details.url).catch((err: unknown) => {
        logger.error({ err }, "Could not open an external link");
      });
    }
    return { action: "deny" };
  });
  const log = logger.child({
    windowId: window.id,
    role: monitor ? "monitor" : "transcoder",
  });
  window.webContents.on("preload-error", (_event, _path, err) => {
    log.error({ err }, "Preload failed");
  });
  window.webContents.on(
    "render-process-gone",
    (_event, { reason, exitCode }) => {
      if (reason !== "clean-exit") {
        log.error({ reason, exitCode }, "Renderer exited unexpectedly");
      }
    },
  );
  const load = MAIN_WINDOW_VITE_DEV_SERVER_URL
    ? window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
    : window.loadFile(
        join(__dirname, "../renderer", MAIN_WINDOW_VITE_NAME, "index.html"),
      );
  void load.catch((err: unknown) => {
    if (!window.isDestroyed()) {
      log.error({ err }, "Could not load renderer");
      window.destroy();
    }
  });
  return window;
}

let editor: BrowserWindow | undefined;

function showTranscoder(): void {
  if (editor && !editor.isDestroyed()) {
    revealWindow(editor);
    return;
  }

  const area = screen.getDisplayNearestPoint(
    screen.getCursorScreenPoint(),
  ).workArea;
  const width = Math.min(350, area.width);
  const height = Math.min(650, area.height);
  editor = createWindow({
    width,
    height,
    x: area.x + Math.max(0, area.width - width - 16),
    y: area.y + Math.min(16, area.height - height),
  });
  registerTranscoderIpc(editor);
  attachMonitor(editor, (bounds) => createWindow(bounds, true));
  editor.once("closed", () => {
    editor = undefined;
    setCommandWindow();
  });
}

async function startApplication(): Promise<void> {
  // Windows installer events must run even when the app is already open.
  if (handleSquirrelEvent()) {
    return;
  }
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }

  app.on("second-instance", showTranscoder);
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });

  await app.whenReady();
  if (isDevelopment && process.platform === "darwin") {
    app.dock?.setIcon(join(app.getAppPath(), "resources/icon-mac.png"));
  }
  if (process.platform === "win32") {
    app.setAppUserModelId(
      isDevelopment ? process.execPath : "com.squirrel.fe250228.fe250228",
    );
  }
  app.on("browser-window-created", (_, window) => {
    watchWindowShortcuts(window);
  });
  installApplicationMenu(isDevelopment);
  app.on("activate", showTranscoder);
  showTranscoder();
}

void startApplication().catch((err: unknown) => {
  logger.fatal({ err }, "Could not start Transcoder");
  app.exit(1);
});
