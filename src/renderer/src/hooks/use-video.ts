import type { VideoItem } from "@shared/types";

import { feedback } from "../feedback";
import { useVideoStore } from "../store/use-video-store";

import { useConvertStore } from "./use-convert";

let isSelectingVideos = false;

export async function openVideos(files?: File[]): Promise<boolean> {
  if (isSelectingVideos) {
    return false;
  }
  isSelectingVideos = true;
  try {
    const videos = await (files
      ? window.electronApi.dropVideos(files)
      : window.electronApi.selectVideos());
    if (!videos) {
      return false;
    }
    const { videoList, setVideoList } = useVideoStore.getState();
    const seen = new Set(videoList.map((v) => v.filepath));
    const added: VideoItem[] = [];
    for (const video of videos) {
      if (!seen.has(video.filepath)) {
        seen.add(video.filepath);
        added.push({ ...video, progress: 0, state: "pending" });
      }
    }
    if (added.length) {
      setVideoList([...videoList, ...added]);
      feedback.message.success(
        `Added ${added.length} video${added.length === 1 ? "" : "s"}`,
        "add-video",
      );
    } else if (videos.length) {
      feedback.message.warning("Already in the queue", "add-video");
    } else {
      feedback.message.warning("No supported videos found", "add-video");
    }
    return added.length > 0;
  } catch {
    feedback.message.error("Could not load videos", "add-video");
    return false;
  } finally {
    isSelectingVideos = false;
  }
}

export function removeVideo(idx: number): void {
  const { videoList, setVideoList } = useVideoStore.getState();
  if (videoList[idx]?.state === "convert") {
    feedback.message.error(
      "Wait for transcoding to finish before removing this video",
      "remove-video",
    );
    return;
  }
  setVideoList(videoList.filter((_, i) => i !== idx));
}

export function removeAll(): void {
  if (useConvertStore.getState().isConverting) {
    return;
  }
  feedback.modal.confirm({
    title: "Clear the queue?",
    content: "This will remove every video from the queue.",
    confirmText: "Clear All",
    destructive: true,
    onOk: () => {
      useVideoStore.getState().setVideoList([]);
    },
  });
}

export function resetAll(): void {
  if (useConvertStore.getState().isConverting) {
    return;
  }
  feedback.modal.confirm({
    title: "Reset the queue?",
    content: "All videos will return to Pending.",
    confirmText: "Reset All",
    onOk: () => {
      const { videoList, setVideoList } = useVideoStore.getState();
      setVideoList(
        videoList.map((v) => ({ ...v, progress: 0, state: "pending" })),
      );
    },
  });
}
