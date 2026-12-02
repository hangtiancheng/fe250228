import type { IpcMainInvokeEvent } from 'electron'
import { BrowserWindow, ipcMain } from 'electron'

import FfmpegConverter from './ffmpeg-converter'
import { selectDir } from './select-directory'
import type { ConvertSettings, IpcChannel, VideoItem } from './types'
import { WindowAction } from './types'

let ffmpegConverter: FfmpegConverter | undefined = undefined

ipcMain.handle('window:control' satisfies IpcChannel, (event, action: WindowAction): void => {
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
})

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

ipcMain.on('stop' satisfies IpcChannel, () => {
  ffmpegConverter?.stop()
})
