import type { MonitorAction, MonitorSnapshot } from "@shared/types";
import { useEffect } from "react";

import { feedback } from "../feedback";
import { useConfirmStore } from "../store/use-confirm-store";
import { useSettingsStore } from "../store/use-settings-store";
import { useVideoStore } from "../store/use-video-store";

import { useConvertStore } from "./use-convert";

export function openMonitor(): void {
  void window.electronApi.openMonitor().catch(() => {
    feedback.message.error("Could not open Mini Monitor", "monitor");
  });
}

function snapshot(): MonitorSnapshot {
  const { videoList } = useVideoStore.getState();
  const active = videoList.find((v) => v.state === "convert");
  const pending = videoList.find((v) => v.state === "pending");
  const current =
    active ??
    pending ??
    videoList.find((v) => v.state === "error") ??
    videoList.at(-1);
  let action: MonitorAction | null = null;
  if (!useConfirmStore.getState().options) {
    if (useConvertStore.getState().isConverting) {
      action = "stop";
    } else if (pending) {
      action =
        useConvertStore.getState().invalidDir ===
        useSettingsStore.getState().outputDir
          ? "settings"
          : "start";
    }
  }
  return {
    filename: current?.filename ?? "",
    state: current?.state ?? "empty",
    progress: current?.progress ?? 0,
    completed: videoList.filter((v) => v.state === "done").length,
    total: videoList.length,
    action,
  };
}

export function useMonitor(runCommand: (command: MonitorAction) => void): void {
  useEffect(() => {
    let connected = false;
    function publish(): void {
      if (connected) {
        window.electronApi.publishMonitor(snapshot());
      }
    }
    const unsubscribe = window.electronApi.subscribeMonitor((command) => {
      if (command === "sync" || command === "disconnect") {
        connected = command === "sync";
        publish();
      } else if (command === snapshot().action) {
        runCommand(command);
      }
    });
    const subscriptions = [
      unsubscribe,
      useSettingsStore.subscribe(publish),
      useVideoStore.subscribe(publish),
      useConvertStore.subscribe(publish),
      useConfirmStore.subscribe(publish),
    ];
    return () => {
      for (const dispose of subscriptions) {
        dispose();
      }
    };
  }, [runCommand]);
}
