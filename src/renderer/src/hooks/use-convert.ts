import { create } from "zustand";

import { feedback } from "../feedback";
import { useSettingsStore } from "../store/use-settings-store";
import { useVideoStore } from "../store/use-video-store";

export const useConvertStore = create<{
  isConverting: boolean;
  invalidDir: string | null;
}>(() => ({ isConverting: false, invalidDir: null }));
let stopping = false;

export function startConvert(): void {
  if (useConvertStore.getState().isConverting) {
    return;
  }
  stopping = false;
  useConvertStore.setState({ isConverting: true });
  void runQueue().finally(() => {
    useConvertStore.setState({ isConverting: false });
  });
}

async function runQueue() {
  let started = false;
  while (!stopping) {
    const { videoList, patchVideo } = useVideoStore.getState();
    const video = videoList.find((v) => v.state === "pending");
    if (!video) {
      if (!started) {
        feedback.message.warning(
          "Add or reset videos to start transcoding",
          "convert",
        );
      }
      return;
    }
    started = true;
    const { filepath, filename } = video;
    const { size, frame, outputDir } = useSettingsStore.getState();
    patchVideo(filepath, { state: "convert", progress: 0 });
    const result = await window.electronApi
      .convert(filepath, { size, frame, outputDir })
      .catch(() => "failed");
    useConvertStore.setState({
      invalidDir: result === "invalid-directory" ? outputDir : null,
    });
    if (result === "done") {
      patchVideo(filepath, { state: "done", progress: 100 });
      feedback.message.success(`Finished transcoding ${filename}`);
      continue;
    }
    if (result === "failed") {
      patchVideo(filepath, { state: "error" });
      feedback.message.error(`Could not transcode ${filename}`, "convert");
    } else {
      patchVideo(filepath, { state: "pending", progress: 0 });
      feedback.message.warning(
        result === "cancelled"
          ? "Transcoding stopped"
          : "Select an available output folder in Settings",
        "convert",
      );
    }
    return;
  }
}

export function stopConvert(): void {
  if (!useConvertStore.getState().isConverting || stopping) {
    return;
  }
  stopping = true;
  window.electronApi.stop();
}

export function subscribeProgress() {
  return window.electronApi.subscribeMain((filepath, percent) => {
    const { videoList, patchVideo } = useVideoStore.getState();
    if (
      Number.isFinite(percent) &&
      videoList.some((v) => v.filepath === filepath && v.state === "convert")
    ) {
      patchVideo(filepath, { progress: Number(percent.toFixed(1)) });
    }
  });
}
