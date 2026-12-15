// App whenReady ->
// Create window ->
// Load preload ->
// Load index.html ->
// Load renderer

import { join } from "node:path";

import { app, shell, BrowserWindow } from "electron";

import {
  installApplicationMenu,
  setApplicationCommandsEnabled,
  watchAlwaysOnTop,
} from "./application-menu";
import "./ipc-handlers";
import { logger } from "./logger";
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

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 350,
    height: 650,
    x: 1300,
    y: 10,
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
      preload: join(__dirname, "preload.cjs"),
      // Run the preload script in a separate JavaScript context from the page.
      contextIsolation: true,
      // Restrict the renderer's direct access to operating system resources.
      sandbox: true,
    },
  });
  watchAlwaysOnTop(mainWindow);
  mainWindow.once("ready-to-show", () => {
    setApplicationCommandsEnabled(true);
    mainWindow.show();
  });
  mainWindow.webContents.on("will-navigate", (event) => {
    if (event.url !== mainWindow.webContents.getURL()) {
      event.preventDefault();
    }
  });
  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (/^https?:\/\//iu.test(details.url)) {
      void shell.openExternal(details.url).catch((err: unknown) => {
        logger.error({ err }, "Could not open an external link");
      });
    }
    return { action: "deny" };
  });
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(
      join(__dirname, "../renderer", MAIN_WINDOW_VITE_NAME, "index.html"),
    );
  }
}

if (!handleSquirrelEvent()) {
  void app.whenReady().then(() => {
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
    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });
}

app.on("window-all-closed", () => {
  setApplicationCommandsEnabled(false);
  if (process.platform !== "darwin") {
    app.quit();
  }
});
