# renderer 进程与 contextBridge

> Electron 渲染进程的世界模型, `contextBridge.exposeInMainWorld` 和 `contextBridge.exposeInIsolatedWorld`

一个 Electron 渲染进程可以有多个 JS 世界, 多个 JS 世界共享同一棵 DOM 树, 但每个 JS 世界有独立的全局对象 globalThis、原型链 prototype chain 和全局变量

```text
渲染进程 (renderer process)
│
├─ Main World (world 0)
│    执行页面的 js 代码
│    window / document 指向 Main World 的 globalThis, globalThis.document
│
├─ Isolated World (world 999)
│    开启 contextIsolation 时, 执行 preload 脚本
│    有有独立的全局对象 globalThis、原型链 prototype chain 和全局变量
│    可以读写 DOM, 也能拿到 ipcRenderer, contextBridge 等特权 API
│
└─ 共享同一棵 DOM 树
     修改 DOM, Main World 和 Isolated World 都可见, 修改 JS 全局对象互不影响
```

### Main World

执行页面的 JS 代码的世界, world id 为 0; Main World 的 JS 页面代码不可信

### Isolated World

一个 Electron 渲染进程中额外创建的 JS 上下文, 该上下文和 Main World 共享同一颗 DOM 树, 但是 JS 全局隔离; `contextIsolation: true` 时, preload 脚本跑在 Electron 渲染进程的 Isolated World (world id 为 999); 自定义隔离世界建议使用 >= 1000 的 id

隔离世界不是为了限制 DOM 操作, 而是把 preload 脚本的「可信代码 + 特权 API」与 Main World 不可信页面代码, 同时避免页面代码污染原型链影响 preload 脚本

### 自定义隔离世界 (id >= 1000+)

- Main World 主世界的 id = 0
- Isolated World 隔离世界的 id = 999
- 自定义隔离世界的 id >= 1000
  - 使用 `webFrame.executeJavaScriptInIsolatedWorld(1004, { name, securityOrigin, csp })` 创建自定义隔离世界
  - name 自定义世界名
  - securityOrigin 安全源
  - csp 内容安全策略

```ts
// 在 world 1004 中跑一个脚本, 该 world 没有 preload 特权
webFrame.executeJavaScriptInIsolatedWorld(1004, [
  { code: 'window.addEventListener("click", () => console.log("plugin"))' }
])

// 再将这套受控 API 提供给 world 1004
contextBridge.exposeInIsolatedWorld(1004, 'pluginApi', {
  ping: () => 'pong'
})
```

world 1004 和 Main World 主世界 (id = 0)、Isolated World 隔离世界 (id = 999) 一样共享一颗 DOM 树、JS 全局隔离，但是默认没有 preload 特权: 拿不到 ipcRenderer, contextBridge 等特权 API, 除非通过 `exposeInIsolatedWorld` 显式传递

自定义隔离世界用途: 运行第三方脚本或插件, 提供给该隔离世界一套受控 API, 同时页面看不到该受控 API

(自定义) 隔离世界和 Main World 共享渲染进程、共享同一颗 DOM 树, 不是安全沙箱; (自定义) 隔离世界可以读写 DOM, 页面导航后, 所有 world 会重建, id 仅在当前框 (frame, 不是帧) 内有效

## 什么时候用哪个

- 页面需要调用 (窗口控制、选择目录等): 使用 `exposeInMainWorld`
- 只有隔离世界的代码需要、页面无需调用: 使用 `exposeInIsolatedWorld`。

## 5. 一次完整调用

```text
页面 JS (world 0)            window.electronApi.convert(...)
  ↓
preload 脚本 (world 999)      ipcRenderer.invoke(ipcChannels.startConversion, ...)
  ↓
主进程                       ipcMain.handle(ipcChannels.startConversion, ...)
```
