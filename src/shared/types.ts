export type VideoState = 'pending' | 'convert' | 'done' | 'error'

export interface ConvertSettings {
  size: string
  frame: number
  outputDir?: string
}

export interface VideoFile {
  filename: string
  filepath: string
}

export interface VideoItem extends VideoFile {
  progress: number
  state: VideoState
}

export interface ErrorReplyVal {
  code: 0x0 | 0x1
  detail?: string
}

export type IpcChannel =
  | 'app:command'
  | 'app:menu'
  | 'window:control'
  | 'convert'
  | 'select:dir'
  | 'select:videos'
  | 'main:publish'
  | 'stop'

export enum WindowAction {
  Minimize = 'minimize',
  Close = 'close'
}
