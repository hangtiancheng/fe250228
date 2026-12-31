import type { JSX } from "react";

import { useSettingsStore } from "../store/use-settings-store";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

export default function BasicSettings(): JSX.Element {
  const size = useSettingsStore((s) => s.size);
  const frame = useSettingsStore((s) => s.frame);
  const sizeOptions = useSettingsStore((s) => s.sizeOptions);
  const frameOptions = useSettingsStore((s) => s.frameOptions);
  const setSize = useSettingsStore((s) => s.setSize);
  const setFrame = useSettingsStore((s) => s.setFrame);

  return (
    <section className="flex gap-2 max-[300px]:flex-col">
      <Select
        value={size}
        onValueChange={(v) => {
          if (v != null) {
            setSize(v);
          }
        }}
      >
        <SelectTrigger
          aria-label="Resolution"
          className="min-w-0 flex-1 max-[300px]:w-full max-[300px]:flex-none"
        >
          <SelectValue placeholder="Select resolution" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {sizeOptions.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        value={frame}
        onValueChange={(v) => {
          if (v != null) {
            setFrame(v);
          }
        }}
      >
        <SelectTrigger
          aria-label="Frame rate"
          className="w-28 max-[300px]:w-full"
        >
          <SelectValue>
            {(value) => (value == null ? "Frame rate" : `${value} fps`)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {frameOptions.map((v) => (
              <SelectItem key={v} value={v}>
                {`${v} fps`}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </section>
  );
}
