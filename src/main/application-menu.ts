import type { AppCommand } from "@shared/app-commands";
import { appCommands } from "@shared/app-commands";
import { ipcChannels } from "@shared/types";
import type { BaseWindow, MenuItemConstructorOptions } from "electron";
import { app, BrowserWindow, ipcMain, Menu, shell } from "electron";

import { homepage } from "../../package.json";

import { logger } from "./logger";

const isMac = process.platform === "darwin";

let commandWindow: BrowserWindow | undefined;

function getTargetWindow(
  focusedWindow: BaseWindow | undefined,
): BrowserWindow | undefined {
  return focusedWindow instanceof BrowserWindow ? focusedWindow : commandWindow;
}

const alwaysOnTopMenuItem = {
  id: "alwaysOnTop",
  label: "Always on Top",
  type: "checkbox",
  enabled: false,
  click: (item, focusedWindow) => {
    const targetWindow = getTargetWindow(focusedWindow);
    targetWindow?.setAlwaysOnTop(item.checked);
  },
} satisfies MenuItemConstructorOptions;

function commandItem(command: AppCommand): MenuItemConstructorOptions {
  const definition = appCommands[command];

  return {
    id: command,
    label: definition.label,
    accelerator:
      "key" in definition ? `CommandOrControl+${definition.key}` : undefined,
    enabled: false,
    click: () => {
      const targetWindow = commandWindow;
      if (
        !targetWindow ||
        targetWindow.isDestroyed() ||
        targetWindow.webContents.isLoadingMainFrame()
      ) {
        return;
      }
      if (command !== "monitor" && !targetWindow.isFocused()) {
        targetWindow.show();
      }
      targetWindow.webContents.send(ipcChannels.appCommand, command);
    },
  };
}

export function installApplicationMenu(isDevelopment: boolean): void {
  const template: MenuItemConstructorOptions[] = [
    {
      label: "File",
      submenu: [
        commandItem("addVideos"),
        { type: "separator" },
        { role: "close", label: "Close Window" },
        ...(isMac
          ? []
          : ([
              { role: "quit", label: "Quit" },
            ] satisfies MenuItemConstructorOptions[])),
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo", label: "Undo" },
        { role: "redo", label: "Redo" },
        { type: "separator" },
        { role: "cut", label: "Cut" },
        { role: "copy", label: "Copy" },
        { role: "paste", label: "Paste" },
        ...(isMac
          ? ([
              { role: "pasteAndMatchStyle", label: "Paste and Match Style" },
            ] satisfies MenuItemConstructorOptions[])
          : []),
        { role: "delete", label: "Delete" },
        { role: "selectAll", label: "Select All" },
        ...(isMac
          ? ([
              { type: "separator" },
              {
                label: "Speech",
                submenu: [
                  { role: "startSpeaking", label: "Start Speaking" },
                  { role: "stopSpeaking", label: "Stop Speaking" },
                ],
              },
            ] satisfies MenuItemConstructorOptions[])
          : []),
      ],
    },
    {
      label: "View",
      submenu: [
        commandItem("commandPalette"),
        { type: "separator" },
        commandItem("home"),
        commandItem("monitor"),
        ...(isMac ? [] : [commandItem("settings")]),
      ],
    },
    {
      label: "Window",
      role: "windowMenu",
      submenu: [
        { role: "minimize", label: "Minimize" },
        alwaysOnTopMenuItem,
        ...(isMac
          ? ([
              { type: "separator" },
              { role: "front", label: "Bring All to Front" },
            ] satisfies MenuItemConstructorOptions[])
          : []),
      ],
    },
  ];

  if (isMac) {
    template.unshift({
      label: app.name,
      role: "appMenu",
      submenu: [
        { role: "about", label: `About ${app.name}` },
        commandItem("settings"),
        { type: "separator" },
        { role: "services", label: "Services" },
        { type: "separator" },
        { role: "hide", label: `Hide ${app.name}` },
        { role: "hideOthers", label: "Hide Others" },
        { role: "unhide", label: "Show All" },
        { type: "separator" },
        { role: "quit", label: `Quit ${app.name}` },
      ],
    } satisfies MenuItemConstructorOptions);
  }

  if (isDevelopment) {
    template.push({
      label: "Developer",
      submenu: [
        { role: "reload", label: "Reload" },
        { role: "forceReload", label: "Force Reload" },
        { role: "toggleDevTools", label: "Toggle Developer Tools" },
      ],
    });
  }

  template.push({
    role: "help",
    label: "Help",
    submenu: [
      {
        label: "GitHub Repository",
        click: () => {
          void shell.openExternal(homepage).catch((err: unknown) => {
            logger.error({ err }, "Could not open the GitHub repository");
          });
        },
      },
    ],
  } satisfies MenuItemConstructorOptions);

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

export function setCommandWindow(window?: BrowserWindow): void {
  commandWindow = window;
  const menu = Menu.getApplicationMenu();
  if (!menu) {
    return;
  }

  for (const command of Object.keys(appCommands)) {
    const item = menu.getMenuItemById(command);
    if (item) {
      item.enabled = !!window;
    }
  }
}

export function watchAlwaysOnTop(window: BrowserWindow): void {
  const item = Menu.getApplicationMenu()?.getMenuItemById(
    alwaysOnTopMenuItem.id,
  );
  if (!item) {
    return;
  }

  const sync = (): void => {
    const target = BrowserWindow.getFocusedWindow() ?? commandWindow;
    item.enabled = !!target && !target.isDestroyed();
    item.checked = item.enabled && !!target?.isAlwaysOnTop();
  };

  sync();
  window.on("focus", sync);
  window.on("always-on-top-changed", sync);
  window.once("closed", sync);
}

ipcMain.on(ipcChannels.showAppMenu, (event, x: number, y: number) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (
    isMac ||
    !window ||
    event.senderFrame !== event.sender.mainFrame ||
    !Number.isSafeInteger(x) ||
    !Number.isSafeInteger(y)
  ) {
    return;
  }
  Menu.getApplicationMenu()?.popup({ window, x, y });
});
