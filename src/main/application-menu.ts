import type { AppCommand } from '@shared/app-commands'
import { appCommands } from '@shared/app-commands'
import type { IpcChannel } from '@shared/types'
import type { MenuItemConstructorOptions } from 'electron'
import { app, BrowserWindow, ipcMain, Menu, shell } from 'electron'

import { homepage } from '../../package.json'

import { logger } from './logger'

const isMac = process.platform === 'darwin'

function commandItem(command: AppCommand): MenuItemConstructorOptions {
  const definition = appCommands[command]

  return {
    id: command,
    label: definition.label,
    accelerator: 'key' in definition ? `CommandOrControl+${definition.key}` : undefined,
    enabled: false,
    click: (_item, focusedWindow) => {
      const window =
        focusedWindow instanceof BrowserWindow ? focusedWindow : BrowserWindow.getAllWindows()[0]
      if (!window || window.webContents.isLoadingMainFrame()) {
        return
      }
      if (!window.isFocused()) {
        window.show()
      }
      window.webContents.send('app:command' satisfies IpcChannel, command)
    }
  }
}

export function installApplicationMenu(isDevelopment: boolean): void {
  const template: MenuItemConstructorOptions[] = [
    {
      label: '文件',
      submenu: [
        commandItem('addVideos'),
        { type: 'separator' },
        { role: 'close', label: '关闭窗口' },
        ...(isMac ? [] : ([{ role: 'quit', label: '退出' }] satisfies MenuItemConstructorOptions[]))
      ]
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        ...(isMac
          ? ([
              { role: 'pasteAndMatchStyle', label: '粘贴并匹配样式' }
            ] satisfies MenuItemConstructorOptions[])
          : []),
        { role: 'delete', label: '删除' },
        { role: 'selectAll', label: '全选' },
        ...(isMac
          ? ([
              { type: 'separator' },
              {
                label: '朗读',
                submenu: [
                  { role: 'startSpeaking', label: '开始朗读' },
                  { role: 'stopSpeaking', label: '停止朗读' }
                ]
              }
            ] satisfies MenuItemConstructorOptions[])
          : [])
      ]
    },
    {
      label: '视图',
      submenu: [
        commandItem('commandPalette'),
        { type: 'separator' },
        commandItem('home'),
        ...(isMac ? [] : [commandItem('settings')])
      ]
    },
    {
      label: '窗口',
      role: 'windowMenu',
      submenu: [
        { role: 'minimize', label: '最小化' },
        ...(isMac
          ? ([
              { type: 'separator' },
              { role: 'front', label: '全部置于前面' }
            ] satisfies MenuItemConstructorOptions[])
          : [])
      ]
    }
  ]

  if (isMac) {
    template.unshift({
      label: app.name,
      role: 'appMenu',
      submenu: [
        { role: 'about', label: `关于 ${app.name}` },
        commandItem('settings'),
        { type: 'separator' },
        { role: 'services', label: '服务' },
        { type: 'separator' },
        { role: 'hide', label: `隐藏 ${app.name}` },
        { role: 'hideOthers', label: '隐藏其他应用' },
        { role: 'unhide', label: '显示全部' },
        { type: 'separator' },
        { role: 'quit', label: `退出 ${app.name}` }
      ]
    } satisfies MenuItemConstructorOptions)
  }

  if (isDevelopment) {
    template.push({
      label: '开发',
      submenu: [
        { role: 'reload', label: '重新加载' },
        { role: 'forceReload', label: '强制重新加载' },
        { role: 'toggleDevTools', label: '切换开发者工具' }
      ]
    })
  }

  template.push({
    role: 'help',
    label: '帮助',
    submenu: [
      {
        label: 'GitHub 仓库',
        click: () => {
          void shell.openExternal(homepage).catch((err: unknown) => {
            logger.error({ err }, 'Could not open the GitHub repository')
          })
        }
      }
    ]
  } satisfies MenuItemConstructorOptions)

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

export function setApplicationCommandsEnabled(enabled: boolean): void {
  const menu = Menu.getApplicationMenu()
  for (const command of Object.keys(appCommands)) {
    const item = menu?.getMenuItemById(command)
    if (item) {
      item.enabled = enabled
    }
  }
}

ipcMain.on('app:menu' satisfies IpcChannel, (event, x: number, y: number) => {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (
    isMac ||
    !window ||
    event.senderFrame !== event.sender.mainFrame ||
    !Number.isSafeInteger(x) ||
    !Number.isSafeInteger(y)
  ) {
    return
  }
  Menu.getApplicationMenu()?.popup({ window, x, y })
})
