import type { IpcMainInvokeEvent } from 'electron'
import { BrowserWindow, ipcMain } from 'electron'

import FfmpegConverter from './ffmpeg-converter'
import { selectDir } from './select-directory'
import type { IConvertSettings, IpcChannel, IVideoItem } from './types'

let ffmpegConverter: FfmpegConverter | undefined = undefined

ipcMain.on('window-control-chan' satisfies IpcChannel, (event, action: unknown) => {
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
  'convert-chan' satisfies IpcChannel,
  async (
    event: IpcMainInvokeEvent,
    videoItem: IVideoItem,
    settings: IConvertSettings
  ): Promise<void> => {
    ffmpegConverter = new FfmpegConverter(event, videoItem, settings)
    await ffmpegConverter.convert()
  }
)

ipcMain.handle('select-dir-chan' satisfies IpcChannel, async (): Promise<string> => {
  return selectDir()
})

ipcMain.on('stop-chan' satisfies IpcChannel, () => {
  ffmpegConverter?.stop()
})
