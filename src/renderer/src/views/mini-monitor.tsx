import {
  ArrowsOutSimpleIcon,
  FilmStripIcon,
  GearSixIcon,
  PlayIcon,
  StopIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { MonitorSnapshot } from "@shared/types";
import { useEffect, useState } from "react";
import type { JSX } from "react";

import { Button } from "../components/ui/button";

const states = {
  empty: "Queue empty",
  pending: "Up next",
  convert: "Transcoding",
  done: "Complete",
  error: "Transcoding failed",
};
const actions = {
  start: { label: "Start", icon: PlayIcon },
  stop: { label: "Stop", icon: StopIcon },
  settings: { label: "Set folder", icon: GearSixIcon },
};

export default function MiniMonitor({
  api,
}: {
  api: NonNullable<Window["monitorApi"]>;
}): JSX.Element {
  const [queue, setQueue] = useState<MonitorSnapshot>();
  useEffect(() => {
    document.title = "Mini Monitor";
    return api.subscribe(setQueue);
  }, [api]);

  const action = queue?.action;
  const control = action && actions[action];
  const percent = queue?.progress ?? 0;
  return (
    <main className="window-frame drag flex h-full flex-col overflow-auto select-none">
      <header className="window-titlebar flex h-10 shrink-0 items-center gap-1.5 border-b px-2">
        <FilmStripIcon
          className="ml-1 size-4 text-ring"
          weight="fill"
          aria-hidden
        />
        <h1 className="truncate text-xs font-semibold" aria-live="polite">
          {queue ? states[queue.state] : "Connecting…"}
        </h1>
        {!!queue?.total && (
          <span className="tnum shrink-0 text-xs text-muted-foreground">
            · {queue.completed}/{queue.total} done
          </span>
        )}
        <Button
          className="no-drag ml-auto"
          variant="ghost"
          size="icon-xs"
          aria-label="Show Transcoder"
          title="Show Transcoder"
          onClick={() => {
            api.showTranscoder();
          }}
        >
          <ArrowsOutSimpleIcon aria-hidden />
        </Button>
        <Button
          className="no-drag hover:bg-destructive hover:text-destructive-foreground"
          variant="ghost"
          size="icon-xs"
          aria-label="Close monitor"
          title="Close monitor"
          onClick={() => {
            window.close();
          }}
        >
          <XIcon aria-hidden />
        </Button>
      </header>
      <div className="flex min-h-16 flex-1 items-center gap-3 px-3.5 max-[300px]:gap-1 max-[300px]:px-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={queue?.filename}>
            {queue?.filename ||
              (queue ? "Add videos in Transcoder" : "Waiting for the queue")}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <div
              className="h-2 flex-1 overflow-hidden rounded-full bg-border"
              role="progressbar"
              aria-label="Current video progress"
              aria-valuenow={percent}
            >
              <div
                className="h-full rounded-full bg-ring data-[state=done]:bg-success data-[state=error]:bg-destructive"
                data-state={queue?.state}
                style={{ width: `${percent}%` }}
              />
            </div>
            <span className="tnum text-xs font-semibold">{percent}%</span>
          </div>
        </div>
        {control && (
          <Button
            className="no-drag"
            size="sm"
            variant={action === "stop" ? "destructive" : "default"}
            onClick={() => {
              api.send(action);
              if (action === "settings") {
                api.showTranscoder();
              }
            }}
          >
            <control.icon weight="fill" aria-hidden />
            {control.label}
          </Button>
        )}
      </div>
    </main>
  );
}
