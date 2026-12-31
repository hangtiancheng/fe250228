import { isResolution, isFrameRate } from "@shared/presets";

import {
  defaultFrame,
  defaultFrameIdx,
  defaultSize,
  defaultSizeIdx,
} from "../constants";
import { feedback } from "../feedback";
import { useSettingsStore } from "../store/use-settings-store";

export function addSize(newItem: string): boolean {
  const trimmed = newItem.trim();
  if (!trimmed) {
    feedback.message.error("Enter a resolution", "settings");
    return false;
  }
  if (!isResolution(trimmed)) {
    feedback.message.error(
      "Use even dimensions up to 8192, e.g. 1920x1080",
      "settings",
    );
    return false;
  }
  const { sizeOptions, setSizeOptions, setSize } = useSettingsStore.getState();
  if (sizeOptions.includes(trimmed)) {
    feedback.message.error("This resolution already exists", "settings");
    return false;
  }
  setSizeOptions([...sizeOptions, trimmed]);
  setSize(trimmed);
  feedback.message.success("Resolution added", "settings");
  return true;
}

export function addFrame(newItem: string): boolean {
  const trimmed = newItem.trim();
  if (!trimmed) {
    feedback.message.error("Enter a frame rate", "settings");
    return false;
  }
  const frame = Number(trimmed);
  if (!/^[1-9]\d{0,2}(?:\.\d{1,3})?$/.test(trimmed) || !isFrameRate(frame)) {
    feedback.message.error(
      "Use 1–240 fps with up to 3 decimal places",
      "settings",
    );
    return false;
  }

  const { frameOptions, setFrameOptions, setFrame } =
    useSettingsStore.getState();
  if (frameOptions.includes(frame)) {
    feedback.message.error("This frame rate already exists", "settings");
    return false;
  }
  setFrameOptions([...frameOptions, frame]);
  setFrame(frame);
  feedback.message.success("Frame rate added", "settings");
  return true;
}

export function removeItem(type: "size" | "frame", idx: number): void {
  const defaultIdx = type === "size" ? defaultSizeIdx : defaultFrameIdx;
  if (idx <= defaultIdx) {
    feedback.message.error("Built-in presets cannot be deleted", "settings");
    return;
  }
  feedback.modal.confirm({
    title: "Delete this preset?",
    confirmText: "Delete",
    destructive: true,
    onOk: () => {
      const store = useSettingsStore.getState();
      if (type === "size") {
        const removed = store.sizeOptions[idx];
        store.setSizeOptions(store.sizeOptions.filter((_, i) => i !== idx));
        if (store.size === removed) {
          store.setSize(defaultSize);
        }
      } else {
        const removed = store.frameOptions[idx];
        store.setFrameOptions(store.frameOptions.filter((_, i) => i !== idx));
        if (store.frame === removed) {
          store.setFrame(defaultFrame);
        }
      }
    },
  });
}
