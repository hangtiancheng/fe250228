# fe250228 · Video Transcoder

A compact Electron desktop app for converting local videos to H.264 MP4. The app processes one file at a time and ships with FFmpeg and FFprobe. Installed builds can convert offline.

[Releases](https://github.com/hangtiancheng/fe250228/releases) · [Report a problem](https://github.com/hangtiancheng/fe250228/issues) · [Renderer and IPC guide](src/renderer/README.md) · [MIT license](LICENSE)

## Convert videos

1. Click **+**, drop files onto it, or use **Cmd/Ctrl + O**. Both entry points probe the actual media. Duplicate paths, still images, audio-only files and unsupported inputs are skipped. The picker includes an **All Files** filter for unusual extensions.
2. Choose a resolution and frame rate. The defaults are **1280x720 at 30 fps**. Use **Settings** (**Cmd/Ctrl + ,**) to choose the output folder or add presets. The system Downloads location is used immediately if no folder is selected.
3. Click **Start transcoding**. Each file uses the settings in effect when it starts. The first video stream excluding cover art and the first audio stream, when present, are used. Subtitles and additional tracks are omitted.
4. Look for a file such as `holiday-1280x720-30-1798300761641.mp4` in the output folder. The final number is a timestamp. Existing files are never replaced.

Custom resolutions use two even integers from 2 through 8192 separated by a lowercase `x`. Frame rates range from 1 through 240 with up to three decimal places, including 23.976 and 29.97. These are input limits. Available memory and encoder capabilities also affect which combinations work. Only custom presets can be deleted.

### Queue and windows

| Control                | Behavior                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Stop                   | Cancels the current encode and leaves it pending. Start retries it from the beginning.                             |
| Reset All              | Returns every entry to pending, including completed files. Running the queue again creates new outputs.            |
| Clear All              | Removes queue entries after confirmation. Source and output files remain on disk.                                  |
| Cmd/Ctrl + K           | Opens the command palette. Search by name, use arrows and Enter, or press Escape.                                  |
| Cmd/Ctrl + J           | Opens Mini Monitor. Minimize Transcoder to keep the monitor visible. Closing the monitor leaves the queue running. |
| Window → Always on Top | Toggles pinning for the focused window. Both windows start pinned.                                                 |

A failed encode pauses the queue and marks its entry **Error**. Start continues with pending files. To retry one failed file, remove and re-add it. A missing output directory leaves the file pending so you can select another folder.

The queue, custom presets and folder selection live in memory. Launching a second instance reveals the existing window. Closing or reloading Transcoder cancels the current task, closes the monitor and clears the session. On macOS, activating the app again creates a new window.

## Develop

Use Node.js 24.12+ and pnpm 12.10.1. Use the project's hoisted dependency layout from [pnpm-workspace.yaml](pnpm-workspace.yaml). A graphical desktop is required to run Electron.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The first launch can download Electron and media tools. Use `pnpm ffmpeg` to prepare the media cache separately. The [source manifest](scripts/ffmpeg-sources.json) pins archives and extracted executables for macOS and Linux x64/arm64 and Windows x64. Windows ARM64 uses the x64 media tools under emulation. The host's `tar` must support its archive format (ZIP on macOS, tar.xz on Linux, 7z on Windows).

### Commands

Use `pnpm` to list scripts and `pnpm <script>` to run one. Install dependencies with `pnpm install --frozen-lockfile`.

| Scripts                                           | Result                                                                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `dev`                                             | Forge development window with Vite hot reload and F12 DevTools                                                   |
| `start` / `preview`                               | Build and launch / launch an existing local build                                                                |
| `ffmpeg`                                          | Verify and prepare the cache for this host                                                                       |
| `format` / `fmt` / `format:check`                 | Format files / alias / check without writing                                                                     |
| `lint` / `lint:fix` / `fix`                       | Check with zero warnings / apply ESLint fixes / fix and format                                                   |
| `typecheck:node` / `typecheck:main`               | Check main, preload, shared code, scripts, tests and configs                                                     |
| `typecheck:web` / `typecheck:renderer`            | Check the renderer and bridge declarations                                                                       |
| `typecheck`                                       | Run both TypeScript projects without emitting files                                                              |
| `test`                                            | Run offline preset, platform and manifest tests                                                                  |
| `test:media`                                      | Generate temporary fixtures and test real probing, output metadata, collisions, failure cleanup and cancellation |
| `check`                                           | Run format checks, lint, type checks and offline tests                                                           |
| `build:main` / `build:preload` / `build:renderer` | Compile one Vite target                                                                                          |
| `build:app`                                       | Type-check and compile all targets under `.vite/`                                                                |
| `build` / `build:unpack` / `package`              | Type-check and package a local app under `out/`                                                                  |
| `make`                                            | Produce installers for the current platform under `out/make/`                                                    |
| `build:mac` / `build:win` / `build:linux`         | Make distributables for the named OS on that host                                                                |
| `release`                                         | Run checks and package locally without uploading                                                                 |

Run `pnpm check`, `pnpm test:media` and `pnpm build` before distributing. For window and queue regression checks see the [manual checklist](src/renderer/README.md#manual-checks).

## Packaging and publishing

Build each installer on its target OS and architecture. [Forge configuration](forge.config.ts) defines the makers, signing, fuses and publisher.

| Host    | Artifacts and requirements                                                                                                                 |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| macOS   | DMG and ZIP. Install Xcode Command Line Tools. Ad hoc signing is configured. Developer ID signing and notarization require separate setup. |
| Windows | Squirrel installer. Test install, shortcut creation, update and uninstall on Windows.                                                      |
| Linux   | AppImage, snap, DEB and RPM. Provide mksquashfs, snapcraft, dpkg, fakeroot and rpmbuild.                                                   |

**Publishing uploads artifacts to GitHub Releases.** Set the intended version in [package.json](package.json) before publishing. Provide `GITHUB_TOKEN` or `GH_TOKEN` with release access via the environment or an untracked root `.env` file. Run exactly one matching command on each host. The [release script](scripts/release.ts) rejects an unknown platform, extra arguments, a host mismatch or a missing token.

| Host    | Upload command       | Alias                |
| ------- | -------------------- | -------------------- |
| macOS   | `pnpm release mac`   | `pnpm release:mac`   |
| Windows | `pnpm release win`   | `pnpm release:win`   |
| Linux   | `pnpm release linux` | `pnpm release:linux` |

## Implementation and troubleshooting

- [Main process](src/main/index.ts) manages windows and native menus. [IPC handlers](src/main/ipc-handlers.ts) scope input paths and folder selection to the current Transcoder document. The [media engine](src/main/ffmpeg-converter.ts) starts subprocesses directly with local-file protocols and a demuxer allowlist. Network streams and playlists are unsupported.
- [Preload](src/preload/index.ts) exposes typed operations through the isolated bridge. [React](src/renderer/src/main.tsx) uses Zustand, Base UI and Tailwind CSS. [Shared types](src/shared/types.ts) define the contracts.
- **Tool download fails** — Check access to the exact URL and archive support. [Setup](scripts/ffmpeg.ts) verifies SHA-256 for downloads, binaries and license text, and retries failed downloads. A mismatch requires reviewing the provider's file. When upgrading, update the version in [ffmpeg-paths.ts](src/main/ffmpeg-paths.ts), URLs, archive paths, all hashes and license digest together. Cache entries live under `.cache/ffmpeg/<version>/<platform-arch>/`.
- **Conversion fails** — Check directory permissions, space, file name length and codec support. Launch from a terminal for stderr diagnostics. FFprobe has a 15-second timeout per probe. Unknown durations may show zero progress until completion.
- **Interrupted output** — Encoding uses a private `.transcode-*` directory in the destination. A successful encode uses a hard link or an exclusive copy on supported fallback paths. Normal cancellation and errors clean up staging. After a forced termination, inspect any leftover staging directories with the app closed.
- **Packaged app cannot find FFmpeg** — Check for both executable files under `resources/app.asar.unpacked/ffmpeg/` inside the application. Packaging includes the media notice and GPL text under `ffmpeg/` in the ASAR.

Project code is licensed under [MIT](LICENSE). Bundled FFmpeg and FFprobe are separately distributed with GPL notices. Review the exact build sources and redistribution materials before publishing.
