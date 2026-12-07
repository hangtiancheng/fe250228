import type { VideoFile } from "@shared/types";

import { feedback } from "../feedback";
import { useVideoStore } from "../store/use-video-store";

import { useConvertStore } from "./use-convert";

let isSelectingVideos = false;

export function addVideo(video: VideoFile): void {
  const { videoList, setVideoList } = useVideoStore.getState();
  if (videoList.some((v) => v.filepath === video.filepath)) {
    feedback.message.error("This video is already in the queue", "add-video");
    return;
  }
  setVideoList([...videoList, { ...video, progress: 0, state: "pending" }]);
  feedback.message.success("Video added", "add-video");
}

export async function openVideos(): Promise<boolean> {
  if (isSelectingVideos) {
    return false;
  }

  isSelectingVideos = true;
  try {
    const videos = await window.electronApi.selectVideos();
    for (const video of videos) {
      addVideo(video);
    }
    return videos.length > 0;
  } catch {
    feedback.message.error("Could not open the video picker", "add-video");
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
