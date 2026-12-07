import { Dialog } from "@base-ui/react/dialog";
import {
  FilmSlateIcon,
  ListIcon,
  MagnifyingGlassIcon,
  MinusIcon,
  XIcon,
} from "@phosphor-icons/react";
import { appCommands } from "@shared/app-commands";
import type { JSX } from "react";

import { feedback } from "../feedback";

import { Button } from "./ui/button";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";

interface NavigationBarProps {
  view: "home" | "settings";
  onNavigate: (view: "home" | "settings") => void;
}

const links = ["home", "settings"] as const;

export default function NavigationBar({
  view,
  onNavigate,
}: NavigationBarProps): JSX.Element {
  const { isMac } = window.electronApi;
  const { label, key } = appCommands.commandPalette;
  const shortcut = isMac ? `⌘${key}` : `Ctrl+${key}`;

  return (
    <header className="window-titlebar drag flex h-12 shrink-0 items-center gap-1 border-b border-border px-2 select-none">
      <div className="flex min-w-0 flex-1 items-center gap-1">
        {isMac ? (
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/30 text-primary-foreground">
            <FilmSlateIcon
              aria-hidden="true"
              weight="bold"
              className="size-3.5"
            />
          </span>
        ) : (
          <Button
            variant="ghost"
            size="icon-xs"
            className="no-drag bg-primary/30 text-primary-foreground"
            aria-label="Application menu"
            aria-haspopup="menu"
            title="Application menu"
            onClick={({ currentTarget }) => {
              const { left, bottom } = currentTarget.getBoundingClientRect();
              window.electronApi.showApplicationMenu(
                Math.round(left),
                Math.round(bottom),
              );
            }}
          >
            <ListIcon aria-hidden="true" weight="bold" />
          </Button>
        )}
        <span className="truncate text-xs font-semibold">Transcoder</span>
      </div>

      <nav className="no-drag" aria-label="Main navigation">
        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={0}
          value={[view]}
          onValueChange={([next]) => {
            if (next === "home" || next === "settings") {
              onNavigate(next);
            }
          }}
        >
          {links.map((link) => (
            <ToggleGroupItem
              key={link}
              value={link}
              className="group-data-[spacing=0]/toggle-group:px-1.5 aria-pressed:bg-accent"
            >
              {appCommands[link].label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </nav>

      <Dialog.Trigger
        render={<Button variant="ghost" size="icon-xs" />}
        className="no-drag text-muted-foreground"
        aria-label={label}
        aria-keyshortcuts={`${isMac ? "Meta" : "Control"}+${key}`}
        title={`${label} (${shortcut})`}
      >
        <MagnifyingGlassIcon aria-hidden="true" weight="bold" />
      </Dialog.Trigger>

      <div className="no-drag flex items-center gap-0.5 border-l border-border pl-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="text-muted-foreground"
          aria-label="Minimize window"
          title="Minimize"
          onClick={() => {
            void window.electronApi.minimizeWindow().catch(() => {
              feedback.message.error(
                "Could not minimize the window",
                "window-control",
              );
            });
          }}
        >
          <MinusIcon aria-hidden="true" weight="bold" className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"
          aria-label="Close window"
          title="Close"
          onClick={() => {
            void window.electronApi.closeWindow().catch(() => {
              feedback.message.error(
                "Could not close the window",
                "window-control",
              );
            });
          }}
        >
          <XIcon aria-hidden="true" weight="bold" className="size-3.5" />
        </Button>
      </div>
    </header>
  );
}
