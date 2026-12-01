import type { IpcMainInvokeEvent } from 'electron'
import { BrowserWindow, ipcMain } from 'electron'

import FfmpegConverter from './ffmpeg-converter'
import { selectDir } from './select-directory'
import type { IConvertSettings, IVideoItem } from './types'

let ffmpegConverter: FfmpegConverter | undefined = undefined

ipcMain.on('windowControlChan', (event, action: unknown) => {
  if (event.senderFrame !== event.sender.mainFrame) {
    return
  }

  const window = BrowserWindow.fromWebContents(event.sender)
  if (action === 'minimize') {
    window?.minimize()
  } else if (action === 'close') {
    window?.close()
  }
})

ipcMain.handle(
  'convertChan',
  async (
    event: IpcMainInvokeEvent,
    videoItem: IVideoItem,
    settings: IConvertSettings
  ): Promise<void> => {
    ffmpegConverter = new FfmpegConverter(event, videoItem, settings)
    await ffmpegConverter.convert()
  }
)

ipcMain.handle('selectDirChan', async (): Promise<string> => {
  return selectDir()
})

ipcMain.on('stopChan', () => {
  ffmpegConverter?.stop()
})
