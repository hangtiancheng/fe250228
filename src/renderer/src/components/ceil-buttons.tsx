import { ArrowClockwiseIcon, PlusIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { useState } from "react";
import type { JSX } from "react";

import { startConvert, useConvertStore } from "../hooks/use-convert";
import { addVideo, openVideos } from "../hooks/use-video";

import { Button } from "./ui/button";
import { Spinner } from "./ui/spinner";

function addFiles(files: FileList): void {
  for (const file of Array.from(files)) {
    if (!file.type.startsWith("video/")) {
      continue;
    }
    addVideo({
      filename: file.name,
      filepath: window.electronApi.getFilePath(file),
    });
  }
}

export default function CeilButtons(): JSX.Element {
  const isConverting = useConvertStore((s) => s.isConverting);
  const [dragOver, setDragOver] = useState(false);

  return (
    <section className="flex items-center justify-center gap-5 py-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Add videos"
        title="Click or drop video files here"
        onClick={() => {
          void openVideos();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => {
          setDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "size-20 cursor-pointer rounded-2xl border-dashed border-input bg-card text-muted-foreground shadow-sm duration-200 hover:border-ring hover:bg-accent hover:text-accent-foreground hover:shadow-md",
          dragOver &&
            "scale-105 border-ring bg-accent text-accent-foreground shadow-md",
        )}
      >
        <PlusIcon aria-hidden="true" className="size-9" />
      </Button>

      <Button
        type="button"
        title="Start transcoding"
        disabled={isConverting}
        onClick={startConvert}
        className="size-20 rounded-2xl"
      >
        {isConverting ? (
          <Spinner className="size-8" />
        ) : (
          <ArrowClockwiseIcon aria-hidden="true" className="size-8" />
        )}
      </Button>
    </section>
  );
}
