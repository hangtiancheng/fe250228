export type VideoState = 'pending' | 'convert' | 'done' | 'error'

export interface IConvertSettings {
  size: string
  frame: number
  outputDir?: string
}

export interface IVideoItem {
  filename: string
  filepath: string
  progress: number
  state: VideoState
}

export interface ErrorReplyVal {
  code: 0x0 | 0x1
  detail?: string
}

export type IpcChannel =
  'window-control-chan' | 'convert-chan' | 'select-dir-chan' | 'main-publish-chan' | 'stop-chan'
