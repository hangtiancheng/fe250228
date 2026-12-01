<div align="center">

# fe250228

**A compact, always-on-top desktop video transcoder built with Electron.**
Drop videos in, pick a resolution and frame rate, and let FFmpeg do the rest.

[![License: MIT](https://img.shields.io/badge/License-MIT-c4afea.svg)](./LICENSE)
[![Electron](https://img.shields.io/badge/Electron-43-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)

</div>

---

## Overview

`fe250228` is a lightweight Electron desktop app that batch-transcodes videos into H.264/MP4 using a fully bundled FFmpeg toolchain. It renders as a small, always-on-top widget with a light lavender UI: add files by click or drag-and-drop, choose a resolution and frame-rate preset, hit start, and watch live progress stream in from the main process — one file after another through a serial queue.

> The in-app UI is localized in Simplified Chinese (`zh-CN`).

## Features

- **Serial batch queue** — pending videos convert one after another automatically; no manual re-start between files
- **Drag & drop or file picker** — multi-select supported, duplicate files are rejected
- **Resolution & frame-rate presets** — built-in options from `320x240` up to `2560x1440` and `24 / 30 / 60 fps`, plus custom presets with format validation
- **Live progress** — per-file percentage read from FFmpeg's progress stream straight into the UI, rendered as an in-card fill bar
- **Full queue control** — stop a running conversion, clear the whole list, or reset everything back to pending
- **Output directory selection** — native OS dialog; falls back to the Downloads folder when unset
- **Zero setup** — FFmpeg and FFprobe binaries ship with the app via `@seankit/ffmpeg` / `@seankit/ffprobe`; no system installation required
- **Hardened renderer** — context isolation plus a strict Content-Security-Policy; only a minimal, typed API surface crosses the process boundary

## Getting Started

Prerequisites: **Node.js 22.17+** and **pnpm** (see `packageManager` in `package.json`).

```sh
pnpm install
pnpm dev       # start Electron Forge and the Vite dev server
```

### Scripts

| Command                                                        | Description                                                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm dev` / `pnpm start`                                      | Launch Electron with Vite renderer HMR                                              |
| `pnpm build` / `pnpm build:unpack`                             | Type-check, compile all three Vite targets, and package a runnable app under `out/` |
| `pnpm build:mac`                                               | Produce macOS DMG and ZIP artifacts                                                 |
| `pnpm build:win`                                               | Produce a Windows Squirrel installer                                                |
| `pnpm build:linux`                                             | Produce Linux AppImage, snap, DEB, and RPM artifacts                                |
| `pnpm release`                                                 | Package locally without uploading                                                   |
| `pnpm release mac` / `pnpm release win` / `pnpm release linux` | Build and upload the selected platform's distributables to GitHub Releases          |
| `pnpm typecheck`                                               | Run `tsc --noEmit` for the node and renderer configs                                |
| `pnpm lint`                                                    | Lint and auto-fix with ESLint                                                       |
| `pnpm format`                                                  | Format the repo with Prettier                                                       |

Run each platform build on its target OS and architecture so pnpm installs matching FFmpeg and FFprobe binaries. For Windows use x64. Linux makers require `mksquashfs`, `snapcraft`, `dpkg`, `fakeroot`, and `rpmbuild`. macOS needs the Xcode Command Line Tools for the DMG maker's dependencies.

macOS builds use ad hoc signing for local execution. Developer ID signing and notarization require separate configuration.

Distributables land in `out/make/`. To publish, set `GITHUB_TOKEN` or `GH_TOKEN` in the environment or the project-root `.env` file. The application uses manual updates from [GitHub Releases](https://github.com/hangtiancheng/fe250228/releases).

## Architecture

The app follows Electron's classic three-process model.

```
┌──────────────────────────────────────────────────────────────────┐
│ Main process (src/main)                                          │
│  window lifecycle · native dialogs · file IO · FFmpeg engine     │
└──────────────────────────────────────────────┬───────────────────┘
                ^ invoke / send                V push (mainPublishChan)
┌───────────────┴──────────────────────────────────────────────────┐
│ Preload (src/preload)                                            │
│  contextBridge → window.api                                     │
│  (convert · selectDir · getFilePath · subscribeMain · stop)      │
└──────────────────────────────────────────────┬───────────────────┘
                ^ window.api.*                 V events
┌───────────────┴──────────────────────────────────────────────────┐
│ Renderer (src/renderer)                                          │
│  React 18 SPA · Zustand stores · Ant Design dark theme           │
└──────────────────────────────────────────────────────────────────┘
```

### IPC channels

| Channel           | Direction       | Pattern         | Purpose                                    |
| ----------------- | --------------- | --------------- | ------------------------------------------ |
| `convertChan`     | Renderer → Main | `invoke/handle` | Start transcoding one video                |
| `selectDirChan`   | Renderer → Main | `invoke/handle` | Open the native directory-selection dialog |
| `stopChan`        | Renderer → Main | `send/on`       | Cancel the running conversion              |
| `mainPublishChan` | Main → Renderer | `send/on`       | Push `convert` / `done` / `error` events   |

`mainPublishChan` payloads: `convert` carries the progress percent, `done` carries the source file's path, and `error` carries `{ code }` — `0x0` for a missing output directory (auto-fallback to Downloads) and `0x1` for cancellation or conversion failure.

### Conversion flow

1. Files added via the picker or drag-and-drop are resolved to real paths with `webUtils.getPathForFile` and stored in the Zustand video store as `pending`.
2. `startConvert` picks the first pending video and invokes `convertChan` with the current settings.
3. The main process uses FFprobe to read the duration and runs FFmpeg with `libx264` at the chosen size and fps, writing to `{outputDir}/{name}-{size}-{frame}-{timestamp}.mp4`.
4. The main process reads elapsed output time from FFmpeg's `-progress` stream and sends percentage updates to the renderer over `mainPublishChan`.
5. On success, the renderer marks the file `done` and starts the next `pending` video. On failure or cancellation, the main process removes the partial output.

> **Packaging note:** `forge.config.ts` verifies the platform binaries before packaging and unpacks the executables. `src/main/ffmpeg-converter.ts` resolves those executables in `app.asar.unpacked` when launching them.

## Project Structure

```
fe250228
├── src
│   ├── main/                  # Main process (Node.js)
│   │   ├── index.ts           # App lifecycle & window creation (350×650, always-on-top)
│   │   ├── ipc.ts             # IPC channel registration
│   │   ├── ffmpeg-converter.ts      # FFmpeg and FFprobe child processes
│   │   ├── dir.ts             # Native directory-selection dialog
│   │   └── types.ts           # Shared types (IVideoItem, IConvertSettings, VideoState…)
│   ├── preload/
│   │   ├── index.ts           # contextBridge — selectively exposes window.api
│   │   └── index.d.ts         # Type declarations for window.api
│   └── renderer/src           # Renderer process (React SPA)
│       ├── main.tsx           # React root & zh-CN locale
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

| Layer   | Technology                                                                        |
| ------- | --------------------------------------------------------------------------------- |
| Shell   | Electron · Vite · Electron Forge                                                  |
| UI      | React 18 · Ant Design 5 (dark algorithm) · Tailwind CSS 4 · @phosphor-icons/react |
| State   | Zustand 5                                                                         |
| Media   | Node.js child processes · bundled FFmpeg/FFprobe binaries                         |
| Tooling | TypeScript (strict, dual node/web tsconfigs) · ESLint · Prettier                  |

## License

[MIT](./LICENSE) © hangtiancheng
