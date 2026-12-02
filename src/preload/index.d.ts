import type { IConvertSettings, IVideoItem, VideoState } from '../main/types'

declare global {
  interface Window {
    electronApi: {
      minimizeWindow: () => void
      closeWindow: () => void
      convert: (videoItem: IVideoItem, settings: IConvertSettings) => Promise<void>
      selectDir: () => Promise<string>
      getFilePath: (file: File) => string
      subscribeMain: (callback: (type: VideoState, replyVal?: unknown) => void) => void
      stop: () => void
    }
  }
}
