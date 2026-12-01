import type { IpcRendererEvent } from 'electron'
import { contextBridge, ipcRenderer, webUtils } from 'electron'

import type { IConvertSettings, IVideoItem, VideoState } from '../main/types'

// preload 脚本指在 renderer 前预加载的脚本, 区别于 renderer 代码, preload 脚本可以拿到 contextBridge, ipcRender 等特权 api

// 顺序
// 创建 BrowserWindow ->
// 启动渲染进程 ->
// 执行 preload 脚本 ->
// 加载页面 index.html ->
// 执行页面 javascript

const api = {
  minimizeWindow: (): void => {
    ipcRenderer.send('windowControlChan', 'minimize')
  },
  closeWindow: (): void => {
    ipcRenderer.send('windowControlChan', 'close')
  },
  convert: async (videoItem: IVideoItem, settings: IConvertSettings): Promise<void> => {
    await ipcRenderer.invoke('convertChan', videoItem, settings)
  },

  selectDir: async (): Promise<string> => {
    const dir: unknown = await ipcRenderer.invoke('selectDirChan')
    return typeof dir === 'string' ? dir : ''
  },

  getFilePath: (file: File): string => {
    return webUtils.getPathForFile(file)
  },

  subscribeMain: (callback: (type_: VideoState, replyVal_?: unknown) => void): void => {
    ipcRenderer.on(
      'mainPublishChan',
      (_event: IpcRendererEvent, type: VideoState, replyVal?: unknown) => {
        callback(type, replyVal)
      }
    )
  },
  stop() {
    ipcRenderer.send('stopChan')
  }
}

// preload with contextIsolation enabled
contextBridge.exposeInMainWorld('api', api)
