import type { ConvertSettings, VideoItem, VideoState } from '../main/types'

declare global {
  interface Window {
    electronApi: {
      minimizeWindow: () => Promise<void>
      closeWindow: () => Promise<void>
      convert: (videoItem: VideoItem, settings: ConvertSettings) => Promise<void>
      selectDir: () => Promise<string>
      getFilePath: (file: File) => string
      subscribeMain: (callback: (type: VideoState, replyVal?: unknown) => void) => void
      stop: () => void
    }
  }
}
