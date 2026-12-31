import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog } from "@base-ui/react/dialog";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowCounterClockwiseIcon,
  EraserIcon,
  FilmSlateIcon,
  GearSixIcon,
  MagnifyingGlassIcon,
  PictureInPictureIcon,
  PlayCircleIcon,
  PlusIcon,
  StopCircleIcon,
} from "@phosphor-icons/react";
import type { AppCommand } from "@shared/app-commands";
import { appCommands } from "@shared/app-commands";
import type { JSX } from "react";
import { useMemo, useRef } from "react";

import { useConvertStore } from "../hooks/use-convert";
import { useVideoStore } from "../store/use-video-store";

export type PaletteCommand =
  Exclude<AppCommand, "commandPalette"> | "start" | "stop" | "reset" | "clear";

interface Command {
  id: PaletteCommand;
  label: string;
  icon: Icon;
  keywords: string;
  key?: string;
}

const commands: Command[] = [
  {
    id: "addVideos",
    ...appCommands.addVideos,
    icon: PlusIcon,
    keywords: "add open import",
  },
  {
    id: "start",
    label: "Start Transcoding",
    icon: PlayCircleIcon,
    keywords: "start convert encode",
  },
  {
    id: "stop",
    label: "Stop Transcoding",
    icon: StopCircleIcon,
    keywords: "stop cancel",
  },
  {
    id: "reset",
    label: "Reset All",
    icon: ArrowCounterClockwiseIcon,
    keywords: "queue restart",
  },
  {
    id: "clear",
    label: "Clear All",
    icon: EraserIcon,
    keywords: "remove delete queue",
  },
  {
    id: "monitor",
    ...appCommands.monitor,
    icon: PictureInPictureIcon,
    keywords: "progress queue floating window",
  },
  {
    id: "home",
    ...appCommands.home,
    icon: FilmSlateIcon,
    keywords: "home back queue",
  },
  {
    id: "settings",
    ...appCommands.settings,
    icon: GearSixIcon,
    keywords: "configure preferences",
  },
];

interface CommandPaletteProps {
  open: boolean;
  onExecute: (command: PaletteCommand) => void;
}

export default function CommandPalette({
  open,
  onExecute,
}: CommandPaletteProps): JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null);
  const { contains } = Autocomplete.useFilter();
  const isConverting = useConvertStore((state) => state.isConverting);
  const hasVideos = useVideoStore((state) => state.videoList.length > 0);
  const hasPendingVideo = useVideoStore((state) =>
    state.videoList.some((video) => video.state === "pending"),
  );
  const availableCommands = useMemo(() => {
    const unavailable: Partial<Record<PaletteCommand, boolean>> = {
      start: isConverting || !hasPendingVideo,
      stop: !isConverting,
      reset: isConverting || !hasVideos,
      clear: isConverting || !hasVideos,
    };
    return commands.filter((command) => !unavailable[command.id]);
  }, [hasPendingVideo, hasVideos, isConverting]);
  const shortcutPrefix = window.electronApi.isMac ? "⌘" : "Ctrl+";

  return (
    <Dialog.Portal>
      <Dialog.Backdrop className="no-drag fixed inset-0 z-50 bg-black/15 data-closed:invisible" />
      <Dialog.Popup
        initialFocus={inputRef}
        className="no-drag fixed inset-x-3 top-[min(4rem,8dvh)] z-50 mx-auto flex max-h-[84dvh] max-w-sm flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl outline-none data-closed:invisible"
      >
        <Dialog.Title className="sr-only">
          {appCommands.commandPalette.label}
        </Dialog.Title>
        <Autocomplete.Root
          inline
          open={open}
          autoHighlight="always"
          items={availableCommands}
          itemToStringValue={(command) => command.label}
          filter={(command, query) =>
            contains(`${command.label} ${command.keywords}`, query.trim())
          }
        >
          <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-3">
            <MagnifyingGlassIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <Autocomplete.Input
              ref={inputRef}
              aria-label="Search commands"
              placeholder="Search commands…"
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Autocomplete.Empty className="px-3 py-6 text-center text-sm text-muted-foreground empty:hidden">
            No matching commands
          </Autocomplete.Empty>
          <Autocomplete.List className="max-h-72 overflow-y-auto p-1.5 data-empty:hidden">
            {(command: Command) => (
              <Autocomplete.Item
                key={command.id}
                value={command}
                onClick={() => {
                  onExecute(command.id);
                }}
                className="flex min-h-9 cursor-default items-center gap-2 rounded-md px-2 text-sm select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
              >
                <command.icon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <span className="flex-1">{command.label}</span>
                {command.key && (
                  <kbd className="rounded border border-border bg-background px-1.5 font-mono text-[0.6875rem] text-muted-foreground">
                    {shortcutPrefix}
                    {command.key}
                  </kbd>
                )}
              </Autocomplete.Item>
            )}
          </Autocomplete.List>
        </Autocomplete.Root>
        <Dialog.Description className="flex flex-wrap gap-x-3 border-t border-border px-3 py-2 text-xs text-muted-foreground">
          <span>
            <kbd>↑↓</kbd> Navigate
          </span>
          <span>
            <kbd>Enter</kbd> Run
          </span>
          <span>
            <kbd>Esc</kbd> Close
          </span>
        </Dialog.Description>
      </Dialog.Popup>
    </Dialog.Portal>
  );
}
