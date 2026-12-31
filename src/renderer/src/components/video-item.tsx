import { Progress as ProgressPrimitive } from "@base-ui/react/progress";
import { XIcon } from "@phosphor-icons/react";
import type { VideoItem, VideoState } from "@shared/types";
import type { JSX } from "react";

import { removeVideo } from "../hooks/use-video";

import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { ProgressIndicator, ProgressTrack } from "./ui/progress";

const stateMeta: Record<
  VideoState,
  {
    label: string;
    fill: string;
    badge: "outline" | "default" | "success" | "destructive";
  }
> = {
  pending: { label: "Pending", fill: "bg-transparent", badge: "outline" },
  convert: { label: "Transcoding", fill: "bg-primary/10", badge: "default" },
  done: { label: "Complete", fill: "bg-success/10", badge: "success" },
  error: { label: "Error", fill: "bg-destructive/10", badge: "destructive" },
};

interface VideoItemProps {
  video: VideoItem;
  idx: number;
}

export default function VideoItem({ video, idx }: VideoItemProps): JSX.Element {
  const meta = stateMeta[video.state];

  return (
    <li className="relative shrink-0 overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm">
      <ProgressPrimitive.Root
        aria-label={`${video.filename} transcoding progress`}
        value={video.progress}
        className="absolute inset-0"
      >
        <ProgressTrack className="h-full rounded-none bg-transparent">
          <ProgressIndicator
            className={`transition-[width] duration-300 ${meta.fill}`}
          />
        </ProgressTrack>
      </ProgressPrimitive.Root>
      <div className="relative flex items-center gap-2.5 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p
            className="truncate text-xs font-medium text-foreground"
            title={video.filename}
          >
            {video.filename}
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            <Badge variant={meta.badge}>{meta.label}</Badge>
            <span
              aria-hidden="true"
              className="tnum font-mono text-[10px] text-muted-foreground"
            >
              {video.progress}%
            </span>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          title="Remove"
          aria-label={`Remove ${video.filename}`}
          disabled={video.state === "convert"}
          onClick={() => {
            removeVideo(idx);
          }}
          className="text-muted-foreground"
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
