import { defineConfig } from 'vite'

import { alias } from './vite.shared.ts'

export default defineConfig(({ command }) => ({
  resolve: { alias },
  build: {
    sourcemap: command === 'serve',
    rolldownOptions: {
      external: ['@seankit/ffmpeg', '@seankit/ffprobe', 'electron-squirrel-startup'],
      output: { entryFileNames: 'main.cjs' }
    }
  }
}))
