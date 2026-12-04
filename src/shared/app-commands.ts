export const appCommands = {
  addVideos: { label: '添加视频', key: 'O' },
  home: { label: '转码' },
  settings: { label: '高级设置', key: ',' },
  commandPalette: { label: '命令面板', key: 'K' }
} as const

export type AppCommand = keyof typeof appCommands
