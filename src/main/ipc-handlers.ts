import { basename } from 'node:path'

import type { ConvertSettings, IpcChannel, VideoFile, VideoItem } from '@shared/types'
import { WindowAction } from '@shared/types'
import type { IpcMainEvent, IpcMainInvokeEvent } from 'electron'
import { BrowserWindow, dialog, ipcMain } from 'electron'

import FfmpegConverter, { filterVideoPaths } from './ffmpeg-converter'
import { logger } from './logger'
import { selectDir } from './select-directory'

let ffmpegConverter: FfmpegConverter | undefined = undefined

// ipcMain.handle: ipcRenderer.invoke -> ipcMain.handle, 请求/响应
// ipcMain.on: ipcRenderer.send -> ipcMain.on, 单向通知, 不等待结果
ipcMain.handle(
  'window:control' satisfies IpcChannel,
  (event: IpcMainInvokeEvent, action: WindowAction): void => {
    if (event.senderFrame !== event.sender.mainFrame) {
      return
    }

    const webContents = event.sender
    const window = BrowserWindow.fromWebContents(webContents)
    if (!window) {
      // Electron native component
      // import { dialog } from 'electron'
      // dialog.showErrorBox('Error', 'Window not found'); return;
      throw new Error('Window not found')
    }
    if (action === WindowAction.Minimize) {
      window.minimize()
    } else if (action === WindowAction.Close) {
      window.close()
    }
  }
)

ipcMain.handle(
  'convert' satisfies IpcChannel,
  async (
    event: IpcMainInvokeEvent,
    videoItem: VideoItem,
    settings: ConvertSettings
  ): Promise<void> => {
    ffmpegConverter = new FfmpegConverter(event, videoItem, settings)
    await ffmpegConverter.convert()
  }
)

ipcMain.handle('select:dir' satisfies IpcChannel, async (): Promise<string> => {
  return selectDir()
})

ipcMain.handle('select:videos' satisfies IpcChannel, async (event): Promise<VideoFile[]> => {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (!window || event.senderFrame !== event.sender.mainFrame) {
    return []
  }

  const { canceled, filePaths } = await dialog.showOpenDialog(window, {
    title: '添加视频',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: '视频',
        extensions: [
          'mp4',
          'mkv',
          'mov',
          'webm',
          'avi',
          'm4v',
          'mpeg',
          'mpg',
          'ts',
          'wmv',
          'flv',
          '3gp'
        ]
      },
      { name: '所有文件', extensions: ['*'] }
    ]
  })

  if (canceled || filePaths.length === 0) {
    return []
  }

  const videoPaths = await filterVideoPaths(filePaths)
  return videoPaths.map((filepath) => ({ filename: basename(filepath), filepath }))
})

ipcMain.on('stop' satisfies IpcChannel, (event: IpcMainEvent) => {
  logger.debug({ webContentsId: event.sender.id }, 'Stop conversion requested')
  ffmpegConverter?.stop()
})
