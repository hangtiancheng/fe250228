import type { ErrorReplyVal } from "@shared/types";
import { create } from "zustand";

import { feedback } from "../feedback";
import { useSettingsStore } from "../store/use-settings-store";
import { useVideoStore } from "../store/use-video-store";

interface ConvertStore {
  isConverting: boolean;
}

export const useConvertStore = create<ConvertStore>()(() => ({
  isConverting: false,
}));

let convertingFilepath = "";
let subscribed = false;

export function startConvert(): void {
  if (useConvertStore.getState().isConverting) {
    return;
  }
  useConvertStore.setState({ isConverting: true });
  callConvert();
}

function callConvert(): void {
  const { videoList, patchVideo } = useVideoStore.getState();
  const video = videoList.find((v) => v.state === "pending");
  if (!video) {
    feedback.message.warning("Add videos to start transcoding", "convert");
    useConvertStore.setState({ isConverting: false });
    return;
  }
  convertingFilepath = video.filepath;
  patchVideo(video.filepath, { state: "convert", progress: 0 });
  const { size, frame, outputDir } = useSettingsStore.getState();
  void window.electronApi
    .convert({ ...video, state: "convert" }, { size, frame, outputDir })
    .catch(() => {
      useConvertStore.setState({ isConverting: false });
      patchVideo(video.filepath, { state: "error" });
      feedback.message.error("Could not start transcoding", "convert");
    });
}

export function stopConvert(): void {
  window.electronApi.stop();
}

export function subscribeMainOnce(): void {
  if (subscribed) {
    return;
  }
  subscribed = true;

  window.electronApi.subscribeMain((type, replyVal) => {
    const { videoList, patchVideo } = useVideoStore.getState();

    switch (type) {
      case "convert": {
        const percent = typeof replyVal === "number" ? replyVal : 0;
        patchVideo(convertingFilepath, {
          progress: parseFloat(percent.toFixed(1)),
        });
        break;
      }

      case "done": {
        const filepath = replyVal as string;
        const video = videoList.find((v) => v.filepath === filepath);
        if (!video) {
          break;
        }
        patchVideo(filepath, { state: "done", progress: 100 });
        feedback.message.success(`Finished transcoding ${video.filename}`);
        const next = useVideoStore
          .getState()
          .videoList.find((v) => v.state === "pending");
        if (next) {
          callConvert();
        } else {
          useConvertStore.setState({ isConverting: false });
        }
        break;
      }

      case "error": {
        const { code, detail } = replyVal as ErrorReplyVal;
        useConvertStore.setState({ isConverting: false });
        if (code === 0x0) {
          patchVideo(convertingFilepath, { state: "pending", progress: 0 });
          useSettingsStore.getState().setOutputDir(detail ?? "");
          feedback.message.error("Select an output folder", "convert");
        } else {
          patchVideo(convertingFilepath, { state: "error" });
          feedback.message.warning("Transcoding ended", "convert");
        }
        break;
      }
    }
  });
}
