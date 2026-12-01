import { defineConfig } from 'vite'

import { alias } from './vite.shared.ts'

export default defineConfig(({ command }) => ({
  resolve: { alias },
  build: {
    sourcemap: command === 'serve',
    rolldownOptions: {
      output: { entryFileNames: 'main.cjs' }
    }
  }
}))
