import { execFile } from 'node:child_process'
import { basename, dirname, resolve } from 'node:path'

import { app } from 'electron'

export function handleSquirrelEvent(): boolean {
  if (process.platform !== 'win32' || !app.isPackaged) {
    return false
  }

  let shortcutCommand: string
  switch (process.argv[1]) {
    case '--squirrel-install':
    case '--squirrel-updated':
      shortcutCommand = '--createShortcut'
      break
    case '--squirrel-uninstall':
      shortcutCommand = '--removeShortcut'
      break
    case '--squirrel-obsolete':
      app.quit()
      return true
    default:
      return false
  }

  const updateExe = resolve(dirname(process.execPath), '..', 'Update.exe')
  execFile(
    updateExe,
    [shortcutCommand, basename(process.execPath)],
    { windowsHide: true, timeout: 10_000 },
    (error) => {
      if (error) {
        console.error('Squirrel.Windows shortcut operation failed', error)
      }
      app.quit()
    }
  )
  return true
}
