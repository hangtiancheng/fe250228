# Transcoder renderer

[Project setup and build commands](../../README.md) · [Bridge types](../preload/globals.d.ts) · [IPC contracts](../shared/types.ts) · [Menu definitions](../shared/app-commands.ts)

## Entry points

[Window creation](../main/index.ts) uses one sandboxed preload with context isolation. The main world and preload share the DOM but have separate JavaScript globals. Only the preload imports Electron APIs. It exposes one bridge per window through [contextBridge](../preload/index.ts).

- Transcoder receives `window.electronApi`. [main.tsx](src/main.tsx) loads the app and toast components for this window. [App](src/app.tsx) routes native commands, palette actions and monitor actions. Confirmation dialogs block queue commands.
- Mini Monitor receives `window.monitorApi` in a separate in-memory partition. It renders [MiniMonitor](src/views/mini-monitor.tsx) and uses the editor's queue snapshot. It has no file picker or conversion bridge.
- Both windows use the same [HTML entry](index.html). The [Vite renderer config](../../vite.renderer.config.ts) adds a nonce and loopback WebSocket access in development. Keep production scripts local and avoid inline event handlers.

## Requests and events

The main process registers [editor handlers](../main/ipc-handlers.ts) and [monitor handlers](../main/monitor.ts) on the individual window's WebContents. Privileged requests must originate in that window's main frame.

| Channel                   | Sender → receiver     | Payload or response                                                                                   |
| ------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------- |
| `app:command`             | Main → editor         | Named menu command, also used for accelerators                                                        |
| `app:show-menu`           | Editor → main         | Menu coordinates in CSS pixels on Windows and Linux                                                   |
| `window:control`          | Editor → main         | Minimize or close the editor                                                                          |
| `dialog:select-directory` | Editor → main         | Returns a resolved folder path or an empty string on cancel                                           |
| `dialog:select-videos`    | Editor → main         | Returns validated files, an empty array for unsupported files, or null on cancel                      |
| `video:drop`              | Editor preload → main | Paths obtained from dropped File objects with webUtils, validated like picker results                 |
| `conversion:start`        | Editor → main         | One accepted path plus size, frame rate and optional folder. Returns a ConversionResult when finished |
| `conversion:stop`         | Editor → main         | Abort the active probe or encode                                                                      |
| `conversion:status`       | Main → editor         | Source path and numeric percentage                                                                    |
| `monitor:open`            | Editor → main         | Create or focus the single monitor                                                                    |
| `monitor:port`            | Main → both preloads  | Transfer one end of a fresh MessageChannelMain to each window                                         |
| `monitor:show-transcoder` | Monitor → main        | Restore and focus the editor                                                                          |

When adding a bridge operation, update the shared contract, register a scoped handler, validate runtime inputs, expose the smallest useful method and update the global declaration. Keep IPC events and message ports inside preload. Return a disposer for each subscription and invoke it in React effect cleanup.

## Queue ownership and transitions

[Import](src/hooks/use-video.ts) merges a validated batch into the current queue by resolved path. [Settings](src/hooks/use-settings.ts) uses the same [preset limits](../shared/presets.ts) as the main process. The [queue runner](src/hooks/use-convert.ts) takes the first pending item, snapshots its settings and waits for the invoke result before starting another file. The UI accepts progress only for the active path. A progress value of 100 alone does not complete a task.

| Result                      | Entry state | Next action                                        |
| --------------------------- | ----------- | -------------------------------------------------- |
| `done`                      | done, 100%  | Continue unless Stop was requested                 |
| `cancelled`                 | pending, 0% | Wait for Start                                     |
| `invalid-directory`         | pending, 0% | Choose an available output folder                  |
| `failed` or rejected invoke | error       | Inspect diagnostics and retry or continue manually |

The main process allows one active conversion per editor. A full navigation, renderer exit or window destruction cancels work and clears path approvals. Closing the editor closes the monitor. On normal quit the main process waits for active conversion cleanup.

### Monitor synchronization

[Preload messaging](../preload/monitor.ts) retains the port until React subscribes. Loading either document replaces both ports. [useMonitor](src/hooks/use-monitor.ts) publishes the filename, state, progress, counts and currently allowed action. Full paths and settings remain in the editor. Incoming actions are checked against the latest snapshot before dispatch. A disconnected monitor waits for a fresh snapshot.

## Layout

The default editor is at most 350 × 650 CSS pixels at normal zoom. The monitor is at most 320 × 126. Electron clamps both to the work area. Tailwind utilities handle wrapping, truncation and viewport-relative popup heights. The editor main region owns vertical scrolling so long queues keep their row heights. Preserve a draggable title region and use `no-drag` for interactive title controls. Shared tokens and Electron drag utilities live in [main.css](src/assets/main.css).

## Manual checks

Use `pnpm dev` for reload checks. Repeat normal operations with the packaged app from `pnpm build`. In DevTools, emulate small viewports including 280 × 320 and 320 × 480.

1. Add a video, its duplicate, audio and an invalid file through the picker and by dropping onto **+**. Only one playable video should remain. Cancel the picker and verify the queue is unchanged.
2. Add 23.976 fps and an even resolution. Reject a duplicate, an odd width and a frame rate over 240. Verify invalid input stays editable. Delete a selected custom preset and check the built-in default returns.
3. Add at least eight videos with long names. Scroll to the last row. Check that Settings, the command palette and confirmation actions remain reachable without horizontal scrolling. Test keyboard navigation, Enter and Escape.
4. Start with the default Downloads location. Verify a file completes, the next starts, and Stop leaves the active item pending. Check Reset All and Clear All confirmations and confirm the original files remain intact.
5. Select a temporary output directory and remove it before starting. Expect a pending entry and a folder prompt. Select a valid folder and retry.
6. Open Mini Monitor, minimize the editor, start and stop from the monitor, then restore the editor. Reload only the monitor and check that progress resumes. Close and reopen it during conversion.
7. Launch a second instance and verify the existing queue is preserved. Reload or close the editor during conversion and check that the process exits and staging files disappear. On macOS, reactivate the app and check for a fresh queue.
