import { XIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { JSX } from "react";

import { defaultFrameIdx, defaultSizeIdx } from "../constants";
import { addFrame, addSize, removeItem } from "../hooks/use-settings";
import { useSettingsStore } from "../store/use-settings-store";

import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "./ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

interface SettingsContentProps {
  type: "size" | "frame";
  placeholder: string;
}

export default function SettingsContent({
  type,
  placeholder,
}: SettingsContentProps): JSX.Element {
  const [newItem, setNewItem] = useState("");
  const size = useSettingsStore((s) => s.size);
  const frame = useSettingsStore((s) => s.frame);
  const sizeOptions = useSettingsStore((s) => s.sizeOptions);
  const frameOptions = useSettingsStore((s) => s.frameOptions);
  const setSize = useSettingsStore((s) => s.setSize);
  const setFrame = useSettingsStore((s) => s.setFrame);

  const isSize = type === "size";
  const options: (string | number)[] = isSize ? sizeOptions : frameOptions;
  const current = isSize ? size : frame;
  const defaultIdx = isSize ? defaultSizeIdx : defaultFrameIdx;
  const label = (v: string | number): string => (isSize ? `${v}` : `${v} fps`);

  const handleAdd = (): void => {
    if (isSize ? addSize(newItem) : addFrame(newItem)) {
      setNewItem("");
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      {isSize ? (
        <Select
          value={size}
          onValueChange={(v) => {
            if (v != null) {
              setSize(v);
            }
          }}
        >
          <SelectTrigger
            aria-label={isSize ? "Resolution" : "Frame rate"}
            className="w-full"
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
      ) : (
        <Select
          value={frame}
          onValueChange={(v) => {
            if (v != null) {
              setFrame(v);
            }
          }}
        >
          <SelectTrigger
            aria-label={isSize ? "Resolution" : "Frame rate"}
            className="w-full"
          >
            <SelectValue>
              {(value: number | null) =>
                value == null ? "Select frame rate" : `${value} fps`
              }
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
      )}

      <div className="flex flex-wrap gap-1.5">
        {options.map((v, idx) => (
          <Badge
            className="h-auto min-h-5"
            key={v}
            variant={current === v ? "default" : "secondary"}
          >
            {label(v)}
            {idx > defaultIdx && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Delete ${label(v)}`}
                title="Delete"
                onClick={() => {
                  removeItem(type, idx);
                }}
                className="-mr-1 size-5 cursor-pointer rounded-full text-inherit opacity-60 hover:bg-transparent hover:text-inherit hover:opacity-100 focus-visible:opacity-100 pointer-coarse:size-8"
              >
                <XIcon aria-hidden="true" className="size-3" />
              </Button>
            )}
          </Badge>
        ))}
      </div>

      <div className="flex gap-2">
        <InputGroup className="flex-1">
          <InputGroupInput
            aria-label={isSize ? "New resolution" : "New frame rate"}
            inputMode={isSize ? "text" : "decimal"}
            maxLength={16}
            value={newItem}
            onChange={(e) => {
              setNewItem(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                handleAdd();
              }
            }}
            placeholder={placeholder}
          />
          {newItem && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                title="Clear"
                onClick={() => {
                  setNewItem("");
                }}
              >
                <XIcon aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        <Button onClick={handleAdd}>Add</Button>
      </div>
    </div>
  );
}
