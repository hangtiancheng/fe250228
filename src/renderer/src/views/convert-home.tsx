import { PictureInPictureIcon } from "@phosphor-icons/react";
import { appCommands } from "@shared/app-commands";
import type { JSX } from "react";

import BasicSettings from "../components/basic-settings";
import CeilButtons from "../components/ceil-buttons";
import FloorButtons from "../components/floor-buttons";
import { Button } from "../components/ui/button";
import VideoList from "../components/video-list";
import { openMonitor } from "../hooks/use-monitor";
import { useVideoStore } from "../store/use-video-store";

export default function ConvertHome(): JSX.Element {
  const count = useVideoStore((s) => s.videoList.length);
  return (
    <div className="flex min-h-full flex-col gap-3 p-3">
      <BasicSettings />
      <CeilButtons />
      <FloorButtons />
      <section className="flex flex-1 flex-col">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="pl-1 text-xs font-semibold">
            Queue{" "}
            <span className="tnum ml-1 text-muted-foreground">{count}</span>
          </h2>
          <Button
            size="xs"
            variant="ghost"
            className="text-secondary-foreground"
            onClick={openMonitor}
          >
            <PictureInPictureIcon aria-hidden="true" />
            {appCommands.monitor.label}
          </Button>
        </div>
        <VideoList />
      </section>
    </div>
  );
}
