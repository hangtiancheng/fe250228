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
