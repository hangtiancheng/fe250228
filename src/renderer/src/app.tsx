import { Dialog } from "@base-ui/react/dialog";
import type { AppCommand } from "@shared/app-commands";
import { useCallback, useEffect, useState } from "react";
import type { JSX } from "react";

import type { PaletteCommand } from "./components/command-palette";
import CommandPalette from "./components/command-palette";
import ConfirmDialog from "./components/confirm-dialog";
import NavigationBar from "./components/navigation-bar";
import {
  startConvert,
  stopConvert,
  subscribeProgress,
} from "./hooks/use-convert";
import { openMonitor, useMonitor } from "./hooks/use-monitor";
import { openVideos, removeAll, resetAll } from "./hooks/use-video";
import { useConfirmStore } from "./store/use-confirm-store";
import ConvertHome from "./views/convert-home";
import ConvertSettings from "./views/convert-settings";

export default function App(): JSX.Element {
  const [view, setView] = useState<"home" | "settings">("home");
  const [paletteOpen, setPaletteOpen] = useState(false);

  const runCommand = useCallback(
    (command: AppCommand | PaletteCommand): void => {
      if (useConfirmStore.getState().options) {
        return;
      }

      setPaletteOpen(command === "commandPalette");
      switch (command) {
        case "home":
        case "settings":
          setView(command);
          break;
        case "addVideos":
          void openVideos().then((selected) => {
            if (selected) {
              setView("home");
            }
          });
          break;
        case "monitor":
          openMonitor();
          break;
        case "start":
          startConvert();
          break;
        case "stop":
          stopConvert();
          break;
        case "reset":
          resetAll();
          break;
        case "clear":
          removeAll();
          break;
      }
    },
    [],
  );

  useMonitor(runCommand);

  useEffect(() => {
    const disposeProgress = subscribeProgress();
    const disposeCommands = window.electronApi.subscribeAppCommand(runCommand);
    return () => {
      disposeProgress();
      disposeCommands();
    };
  }, [runCommand]);

  return (
    <>
      <Dialog.Root open={paletteOpen} onOpenChange={setPaletteOpen}>
        <div className="window-frame flex h-full flex-col overflow-hidden">
          <NavigationBar view={view} onNavigate={setView} />
          <main
            key={view}
            data-view={view}
            className="min-h-0 flex-1 overflow-y-auto data-[view=settings]:scrollbar-none"
          >
            {view === "home" ? <ConvertHome /> : <ConvertSettings />}
          </main>
        </div>
        <CommandPalette open={paletteOpen} onExecute={runCommand} />
      </Dialog.Root>
      <ConfirmDialog />
    </>
  );
}
