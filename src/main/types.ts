export type VideoState = 'pending' | 'convert' | 'done' | 'error'

export interface ConvertSettings {
  size: string
  frame: number
  outputDir?: string
}

export interface VideoItem {
  filename: string
  filepath: string
  progress: number
  state: VideoState
}

export interface ErrorReplyVal {
  code: 0x0 | 0x1
  detail?: string
}

export type IpcChannel = 'window:control' | 'convert' | 'select:dir' | 'main:publish' | 'stop'

export enum WindowAction {
  Minimize = 'minimize',
  Close = 'close'
}
