# Renderer process and contextBridge

An Electron renderer can contain multiple JavaScript worlds. They share a DOM, but each world has its own global object, prototype chain, and global variables. DOM changes are visible across worlds. Changes to JavaScript globals stay in the world where they were made.

```text
Renderer process
│
├─ Main World (world 0)
│    Runs the page's JavaScript.
│    window and document refer to the Main World's globals.
│
├─ Isolated World (world 999)
│    Runs the preload script when contextIsolation is enabled.
│    Can access the DOM and privileged APIs such as ipcRenderer and contextBridge.
│
└─ Shared DOM
```

Context isolation keeps the preload script and its privileged APIs separate from untrusted page code. It also prevents changes to JavaScript prototypes in the Main World from affecting the preload script.

## Custom isolated worlds

Use world IDs of 1000 or greater for custom worlds. They share the renderer process and can read and modify the frame's DOM. World IDs are local to each frame, and navigation replaces the JavaScript contexts. The renderer's operating system sandbox applies to the process as a whole.

A custom world can run plugin code with a limited API exposed specifically to that world. It has access to the APIs explicitly exposed to it through `contextBridge.exposeInIsolatedWorld`.

```ts
webFrame.setIsolatedWorldInfo(1004, { name: "Plugin" });

contextBridge.exposeInIsolatedWorld(1004, "pluginApi", {
  ping: () => "pong",
});

await webFrame.executeJavaScriptInIsolatedWorld(1004, [
  { code: "console.log(window.pluginApi.ping())" },
]);
```

`webFrame.setIsolatedWorldInfo` also accepts a `securityOrigin` and a `csp` to configure the world's origin and Content Security Policy.

## Choosing a bridge method

- Use `exposeInMainWorld` when the page needs to call an API, such as window controls or the folder picker.
- Use `exposeInIsolatedWorld` when JavaScript in a specific isolated world needs the API.

## Example conversion request

```text
Page JavaScript (world 0)    window.electronApi.convert(...)
  ↓
Preload script (world 999)   ipcRenderer.invoke(ipcChannels.startConversion, ...)
  ↓
Main process                 ipcMain.handle(ipcChannels.startConversion, ...)
```

## Mini Monitor and renderer-to-renderer messaging

[Application startup](../main/index.ts) acquires a single-instance lock before creating windows. Launching the app again restores the existing Transcoder window and keeps its queue and monitor intact. On macOS, closing both windows leaves the application running. Activating it again creates a fresh Transcoder window.

Open **Mini Monitor** beside the queue, from **View**, or with **Cmd/Ctrl + J**. Minimize Transcoder to keep only the monitor visible. Use the expand button to bring Transcoder back.

```text
                       Main process
                 new MessageChannelMain()
                 /                       \
        postMessage(port1)         postMessage(port2)
               ↓                           ↓
     Transcoder preload              Monitor preload
             port1 ─── queue snapshot ───→ port2
                   ←── start/stop/settings ──
               ↕                           ↕
       window.electronApi           window.monitorApi
          Zustand queue              Mini Monitor
```

- [Window management](../main/monitor.ts) keeps one independent monitor per Transcoder window. Both windows use sandboxed preloads. The main process transfers fresh ports after either document loads. Closing Transcoder closes the monitor, while closing the monitor leaves the queue running.
- [Preload](../preload/monitor.ts) keeps the ports in the isolated worlds. The monitor only receives a queue summary and the current filename, without local paths. It can request an action or bring Transcoder forward.
- [Queue synchronization](src/hooks/use-monitor.ts) sends an initial snapshot and listens for store changes. Transcoder checks each action against the current queue state and reuses the existing commands. FFmpeg still runs through the original main-process IPC handlers.

To check the connection, add a video, select an output folder and start from the monitor. Reload just the monitor during conversion and check that progress resumes. Close and reopen it to check that the same task is still running. Reloading or closing **Transcoder** stops its active FFmpeg process and resets the in-memory queue. The main process scopes file dialogs, window controls and conversion IPC to the Transcoder document. The monitor uses a separate in-memory session.
