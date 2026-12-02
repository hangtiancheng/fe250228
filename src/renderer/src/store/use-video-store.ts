import { create } from 'zustand'

import type { VideoItem, VideoState } from '../types'

interface VideoStore {
  videoList: VideoItem[]
  setVideoList: (videoList: VideoItem[]) => void
  patchVideo: (filepath: string, patch: Partial<Pick<VideoItem, 'progress' | 'state'>>) => void
}

export const useVideoStore = create<VideoStore>()((set) => ({
  videoList: [],
  setVideoList: (videoList) => {
    set({ videoList })
  },
  patchVideo: (filepath, patch) => {
    set((s) => ({
      videoList: s.videoList.map((v) => (v.filepath === filepath ? { ...v, ...patch } : v))
    }))
  }
}))

export type { VideoItem as IVideoItem, VideoState }
