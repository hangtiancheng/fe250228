import type { AppCommand } from '@shared/app-commands'
import type { ConvertSettings, IpcChannel, VideoFile, VideoItem, VideoState } from '@shared/types'
import { WindowAction } from '@shared/types'
import type { IpcRendererEvent } from 'electron'
import { contextBridge, ipcRenderer, webUtils } from 'electron'

// preload 脚本指在 renderer 前预加载的脚本, 区别于 renderer 代码, preload 脚本可以拿到 contextBridge, ipcRender 等特权 api

// 顺序
// 创建 BrowserWindow ->
// 启动渲染进程 ->
// 执行 preload 脚本 ->
// 加载页面 index.html ->
// 执行页面 javascript

const API_KEY = 'electronApi'

const electronApi = {
  isMac: process.platform === 'darwin',
  showApplicationMenu: (x: number, y: number): void => {
    ipcRenderer.send('app:menu' satisfies IpcChannel, x, y)
  },
  subscribeAppCommand: (callback: (command: AppCommand) => void): (() => void) => {
    const channel = 'app:command' satisfies IpcChannel
    const listener = (_event: IpcRendererEvent, command: AppCommand): void => {
      callback(command)
    }
    ipcRenderer.on(channel, listener)
    return () => {
      ipcRenderer.removeListener(channel, listener)
    }
  },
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
  selectVideos: async (): Promise<VideoFile[]> => {
    const videos: unknown = await ipcRenderer.invoke('select:videos' satisfies IpcChannel)
    if (!Array.isArray(videos)) {
      return []
    }
    return videos.filter(
      (video: unknown): video is VideoFile =>
        typeof video === 'object' &&
        video !== null &&
        'filename' in video &&
        typeof video.filename === 'string' &&
        'filepath' in video &&
        typeof video.filepath === 'string'
    )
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
