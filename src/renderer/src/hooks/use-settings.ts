import {
  defaultFrame,
  defaultFrameIdx,
  defaultSize,
  defaultSizeIdx,
} from "../constants";
import { feedback } from "../feedback";
import { useSettingsStore } from "../store/use-settings-store";

const sizePattern = /^[1-9]\d*x[1-9]\d*$/;
const framePattern = /^[1-9]\d*(\.\d+)?$/;

export function addSize(newItem: string): void {
  const trimmed = newItem.trim();
  if (!trimmed) {
    feedback.message.error("Enter a resolution", "settings");
    return;
  }
  if (!sizePattern.test(trimmed)) {
    feedback.message.error("Enter a resolution like 1920x1080", "settings");
    return;
  }
  const { sizeOptions, setSizeOptions, setSize } = useSettingsStore.getState();
  if (sizeOptions.includes(trimmed)) {
    feedback.message.error("This resolution already exists", "settings");
    return;
  }
  setSizeOptions([...sizeOptions, trimmed]);
  setSize(trimmed);
  feedback.message.success("Resolution added", "settings");
}

export function addFrame(newItem: string): void {
  const trimmed = newItem.trim();
  if (!trimmed) {
    feedback.message.error("Enter a frame rate", "settings");
    return;
  }
  if (!framePattern.test(trimmed)) {
    feedback.message.error("Enter a frame rate like 60", "settings");
    return;
  }
  const frame = Math.round(parseFloat(trimmed) * 10) / 10;
  const { frameOptions, setFrameOptions, setFrame } =
    useSettingsStore.getState();
  if (frameOptions.includes(frame)) {
    feedback.message.error("This frame rate already exists", "settings");
    return;
  }
  setFrameOptions([...frameOptions, frame]);
  setFrame(frame);
  feedback.message.success("Frame rate added", "settings");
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
