import {
  ArrowCounterClockwiseIcon,
  EraserIcon,
  StopCircleIcon,
} from "@phosphor-icons/react";
import type { JSX } from "react";

import { stopConvert, useConvertStore } from "../hooks/use-convert";
import { removeAll, resetAll } from "../hooks/use-video";

import { Button } from "./ui/button";

export default function FloorButtons(): JSX.Element {
  const isConverting = useConvertStore((s) => s.isConverting);

  return (
    <section className="flex flex-wrap justify-center gap-2 pointer-coarse:[&>button]:h-10">
      <Button size="sm" disabled={!isConverting} onClick={stopConvert}>
        <StopCircleIcon aria-hidden="true" data-icon="inline-start" />
        Stop
      </Button>
      <Button
        size="sm"
        variant="destructive"
        disabled={isConverting}
        onClick={removeAll}
      >
        <EraserIcon aria-hidden="true" data-icon="inline-start" />
        Clear All
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={isConverting}
        onClick={resetAll}
      >
        <ArrowCounterClockwiseIcon
          aria-hidden="true"
          data-icon="inline-start"
        />
        Reset All
      </Button>
    </section>
  );
}
