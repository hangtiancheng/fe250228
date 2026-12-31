export const appCommands = {
  addVideos: { label: "Add Videos", key: "O" },
  monitor: { label: "Mini Monitor", key: "J" },
  home: { label: "Transcode" },
  settings: { label: "Settings", key: "," },
  commandPalette: { label: "Command Palette", key: "K" },
} as const;

export type AppCommand = keyof typeof appCommands;
