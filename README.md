<div align="center">

# fe250228

**A compact desktop video transcoder built with Electron.**
Drop videos in, pick a resolution and frame rate, and let FFmpeg do the rest.

[![License: MIT](https://img.shields.io/badge/License-MIT-c4afea.svg)](./LICENSE)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)

</div>

---

## Overview

`fe250228` is a lightweight Electron desktop app that batch-transcodes videos into H.264/MP4 using a fully bundled FFmpeg toolchain. It renders as a small widget with a light lavender UI. Add files with the picker or drag and drop, choose a resolution and frame-rate preset, and watch live progress as the app processes each file in the queue.

## Features

- **Serial batch queue** — pending videos convert one after another automatically; no manual re-start between files
- **Drag & drop or file picker** — multi-select supported, duplicate files are rejected
- **Resolution & frame-rate presets** — built-in options from `320x240` up to `2560x1440` and `24 / 30 / 60 fps`, plus custom presets with format validation
- **Live progress** — per-file percentage read from FFmpeg's progress stream straight into the UI, rendered as an in-card fill bar
- **Full queue control** — stop a running conversion, clear the whole list, or reset everything back to pending
- **Output directory selection** — native OS dialog; falls back to the Downloads folder when unset
- **Mini Monitor** — press Cmd/Ctrl + J to track progress and control the queue while Transcoder is minimized. Launching the app again restores the same queue. Closing the monitor leaves the conversion running.
- **Always on Top** — new windows start pinned above other windows. Toggle **Window → Always on Top** from the macOS menu bar or the app menu button on Windows and Linux.
- **Zero setup** — the app ships with FFmpeg and FFprobe for offline conversion, with no system installation required
- **Hardened renderer** — context isolation plus a strict Content-Security-Policy; only a minimal, typed API surface crosses the process boundary

## Getting Started

Prerequisites: **Node.js 22.17+** and **pnpm** (see `packageManager` in `package.json`).

```sh
pnpm install --frozen-lockfile
pnpm dev       # start Electron Forge and the Vite dev server
```

### Scripts

| Command                                                        | Description                                                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm dev`                                                     | Launch Electron Forge with Vite renderer HMR                                        |
| `pnpm build:app` / `pnpm start`                                | Compile to `.vite/` without packaging, then launch the local build                  |
| `pnpm build` / `pnpm build:unpack`                             | Type-check, compile all three Vite targets, and package a runnable app under `out/` |
| `pnpm build:mac`                                               | Produce macOS DMG and ZIP artifacts                                                 |
| `pnpm build:win`                                               | Produce a Windows Squirrel installer                                                |
| `pnpm build:linux`                                             | Produce Linux AppImage, snap, DEB, and RPM artifacts                                |
| `pnpm release`                                                 | Package locally without uploading                                                   |
| `pnpm release mac` / `pnpm release win` / `pnpm release linux` | Build and upload the selected platform's distributables to GitHub Releases          |
| `pnpm typecheck`                                               | Run `tsc --noEmit` for the node and renderer configs                                |
| `pnpm lint`                                                    | Lint and auto-fix with ESLint                                                       |
| `pnpm format`                                                  | Format the repo with Prettier                                                       |

Run each platform build on its target OS and architecture. The first development launch or build downloads the pinned FFmpeg and FFprobe binaries directly from their build providers. The [FFmpeg download page](https://ffmpeg.org/download.html) lists BtbN for Linux and Gyan for Windows. The macOS builds come from [Martin Riedl’s build server](https://ffmpeg.martin-riedl.de/) for both Intel and Apple Silicon. The exact release URLs are in `scripts/ffmpeg-sources.json`. Later runs reuse the binaries from `.cache/ffmpeg`. The setup script requires `tar` (the built-in Windows `tar.exe` handles 7z). Windows uses x64 binaries, including under x64 emulation on ARM. Linux makers require `mksquashfs`, `snapcraft`, `dpkg`, `fakeroot`, and `rpmbuild`. macOS needs the Xcode Command Line Tools for the DMG maker's dependencies.

macOS builds use ad hoc signing for local execution. Developer ID signing and notarization require separate configuration.

Distributables land in `out/make/`. To publish, set `GITHUB_TOKEN` or `GH_TOKEN` in the environment or the project-root `.env` file. The application uses manual updates from [GitHub Releases](https://github.com/hangtiancheng/fe250228/releases).

## Architecture

The app follows Electron's classic three-process model.

```
┌──────────────────────────────────────────────────────────────────┐
│ Main process (src/main)                                          │
│  window lifecycle · native dialogs · file IO · FFmpeg engine     │
└──────────────────────────────────────────────┬───────────────────┘
                ^ invoke / send                V conversion:status
┌───────────────┴──────────────────────────────────────────────────┐
│ Preload (src/preload)                                            │
│  contextBridge → window.electronApi                             │
│  (convert · selectDir · getFilePath · subscribeMain · stop)      │
└──────────────────────────────────────────────┬───────────────────┘
                ^ window.electronApi.*         V events
┌───────────────┴──────────────────────────────────────────────────┐
│ Renderer (src/renderer)                                          │
│  React 18 SPA · Zustand stores · Ant Design dark theme           │
└──────────────────────────────────────────────────────────────────┘
```

### IPC channels

Channel names use `feature:action` for requests and `feature:event` for notifications. Main and preload use the shared `ipcChannels` object in `src/shared/types.ts`.

| Channel                   | Direction       | Pattern         | Purpose                                    |
| ------------------------- | --------------- | --------------- | ------------------------------------------ |
| `app:command`             | Main → Renderer | `send/on`       | Dispatch an application command            |
| `app:show-menu`           | Renderer → Main | `send/on`       | Show the native application menu           |
| `window:control`          | Renderer → Main | `invoke/handle` | Minimize or close the window               |
| `dialog:select-directory` | Renderer → Main | `invoke/handle` | Open the native directory-selection dialog |
| `dialog:select-videos`    | Renderer → Main | `invoke/handle` | Open the native video picker               |
| `conversion:start`        | Renderer → Main | `invoke/handle` | Start transcoding one video                |
| `conversion:stop`         | Renderer → Main | `send/on`       | Cancel the running conversion              |
| `conversion:status`       | Main → Renderer | `send/on`       | Send progress, completion, or error events |

On `conversion:status`, `convert` carries the progress percentage, `done` carries the source file's path, and `error` carries code `0x0` for a missing output directory (with the Downloads path for fallback) or `0x1` for cancellation or conversion failure.

### Conversion flow

1. Files added via the picker or drag-and-drop are resolved to real paths with `webUtils.getPathForFile` and stored in the Zustand video store as `pending`.
2. `startConvert` picks the first pending video and invokes `conversion:start` with the current settings.
3. The main process uses FFprobe to read the duration and runs FFmpeg with `libx264` at the chosen size and fps, writing to `{outputDir}/{name}-{size}-{frame}-{timestamp}.mp4`.
4. The main process reads elapsed output time from FFmpeg's `-progress` stream and sends percentage updates to the renderer over `conversion:status`.
5. On success, the renderer marks the file `done` and starts the next `pending` video. On failure or cancellation, the main process removes the partial output.

> **Packaging note:** `forge.config.ts` copies the downloaded binaries into the app and leaves the executables outside the ASAR archive. `src/main/ffmpeg-converter.ts` resolves those executables in `app.asar.unpacked` when launching them.

## Project Structure

```
fe250228
├── src
│   ├── main/                  # Main process (Node.js)
│   │   ├── index.ts           # App lifecycle & window creation
│   │   ├── application-menu.ts  # Native menus and the Always on Top toggle
│   │   ├── ipc.ts             # IPC channel registration
│   │   ├── ffmpeg-converter.ts      # FFmpeg and FFprobe child processes
│   │   ├── dir.ts             # Native directory-selection dialog
│   │   └── types.ts           # Shared types (IVideoItem, IConvertSettings, VideoState…)
│   ├── preload/
│   │   ├── index.ts           # contextBridge — selectively exposes window.electronApi
│   │   └── index.d.ts         # Type declarations for window.electronApi
│   └── renderer/src           # Renderer process (React SPA)
│       ├── main.tsx           # React root
│       ├── App.tsx            # View switching (home / settings)
│       ├── views/             # ConvertHome · ConvertSettings
│       ├── components/        # Nav bar, video list, action buttons, settings cards…
│       ├── hooks/             # use-convert (serial queue) · use-video · use-settings
│       ├── store/             # Zustand stores (video list, settings)
│       ├── constants/         # Built-in resolution / frame-rate presets
│       └── feedback.ts        # message/modal bridge for non-component code
├── resources/                 # App icon
├── vite.*.config.ts           # Vite configs for main, preload and renderer
├── forge.config.ts            # Packaging, installer makers and GitHub publisher
└── package.json
```

## Tech Stack

| Layer   | Technology                                                       |
| ------- | ---------------------------------------------------------------- |
| Shell   | Electron · Vite · Electron Forge                                 |
| UI      | React 18 · Tailwind CSS 4 · @phosphor-icons/react                |
| State   | Zustand 5                                                        |
| Media   | Node.js child processes · bundled FFmpeg/FFprobe binaries        |
| Tooling | TypeScript (strict, dual node/web tsconfigs) · ESLint · Prettier |

## License

[MIT](./LICENSE) © hangtiancheng
