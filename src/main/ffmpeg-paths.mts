import { join } from "node:path";

export const ffmpegVersion = "9.0.2";
export const ffmpegTools = ["ffmpeg", "ffprobe"] as const;
export type FfmpegTool = (typeof ffmpegTools)[number];

export function ffmpegPlatform(platform: string, arch: string) {
  return platform === "win32" && arch === "arm64"
    ? "win32-x64"
    : `${platform}-${arch}`;
}

export function ffmpegCachePath(
  appPath: string,
  platform: string,
  arch: string,
) {
  return join(
    appPath,
    ".cache",
    "ffmpeg",
    ffmpegVersion,
    ffmpegPlatform(platform, arch),
  );
}

export function ffmpegBinaryName(tool: FfmpegTool, platform: string) {
  return platform === "win32" ? `${tool}.exe` : tool;
}
