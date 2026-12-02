import type { IpcRendererEvent } from 'electron'
import { contextBridge, ipcRenderer, webUtils } from 'electron'

import type { ConvertSettings, IpcChannel, VideoItem, VideoState } from '../main/types'
import { WindowAction } from '../main/types'

// preload 脚本指在 renderer 前预加载的脚本, 区别于 renderer 代码, preload 脚本可以拿到 contextBridge, ipcRender 等特权 api

// 顺序
// 创建 BrowserWindow ->
// 启动渲染进程 ->
// 执行 preload 脚本 ->
// 加载页面 index.html ->
// 执行页面 javascript

const API_KEY = 'electronApi'

const electronApi = {
  minimizeWindow: async (): Promise<void> => {
    await ipcRenderer.invoke('window:control' satisfies IpcChannel, WindowAction.Minimize)
  },
  closeWindow: async (): Promise<void> => {
    await ipcRenderer.invoke('window:control' satisfies IpcChannel, WindowAction.Close)
  },
  convert: async (videoItem: VideoItem, settings: ConvertSettings): Promise<void> => {
    await ipcRenderer.invoke('convert' satisfies IpcChannel, videoItem, settings)
  },

  selectDir: async (): Promise<string> => {
    const dir: unknown = await ipcRenderer.invoke('select:dir' satisfies IpcChannel)
    return typeof dir === 'string' ? dir : ''
  },
  getFilePath: (file: File): string => {
    return webUtils.getPathForFile(file)
  },
  subscribeMain: (callback: (type_: VideoState, replyVal_?: unknown) => void): void => {
    ipcRenderer.on(
      'main:publish' satisfies IpcChannel,
      (_event: IpcRendererEvent, type: VideoState, replyVal?: unknown) => {
        callback(type, replyVal)
      }
    )
  },

  stop() {
    ipcRenderer.send('stop' satisfies IpcChannel)
  }
} satisfies Window[typeof API_KEY]

// preload with contextIsolation enabled
contextBridge.exposeInMainWorld(API_KEY, electronApi)
