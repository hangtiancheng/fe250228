import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  convertVideo,
  filterVideoPaths,
} from "../src/main/ffmpeg-converter.ts";
import { ffmpegBinaryName, ffmpegCachePath } from "../src/main/ffmpeg-paths.ts";

const bin = ffmpegCachePath(process.cwd(), process.platform, process.arch);
const tools = {
  ffmpeg: join(bin, ffmpegBinaryName("ffmpeg", process.platform)),
  ffprobe: join(bin, ffmpegBinaryName("ffprobe", process.platform)),
};
const settings = { size: "160x120", frame: 23.976 };

await test("probe, encode, stop, collision and cleanup with bundled tools", async (t) => {
  const dir = await realpath(await mkdtemp(join(tmpdir(), "media-")));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const input = join(dir, "示例 1.mp4");
  const bad = join(dir, "bad.mp4");
  const audio = join(dir, "audio.m4a");
  const controller = new AbortController();
  const { signal } = controller;
  const fixture = (args: string[]) =>
    execFileSync(tools.ffmpeg, ["-v", "error", "-f", "lavfi", "-i", ...args]);
  fixture(["testsrc2=s=320x240:d=2", input]);
  fixture(["anullsrc=d=1", audio]);
  await writeFile(bad, "not a movie");
  assert.deepEqual(
    await filterVideoPaths(
      tools.ffprobe,
      [dir, bad, audio, input, input, "relative.mp4"],
      signal,
    ),
    [input],
  );
  const progress: number[] = [];
  const output = await convertVideo(tools, input, settings, dir, signal, (p) =>
    progress.push(p),
  );
  assert.ok(progress.length && progress.every((p) => p >= 0 && p <= 100));
  const info = execFileSync(
    tools.ffprobe,
    [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_name,width,height,r_frame_rate",
      "-of",
      "csv=p=0",
      output,
    ],
    { encoding: "utf8" },
  );
  assert.equal(info.trim(), "h264,160,120,2997/125");
  const now = t.mock.method(Date, "now", () => 123);
  const collision = join(dir, "示例 1-160x120-23.976-123.mp4");
  await writeFile(collision, "existing");
  const before = await readdir(dir);
  await assert.rejects(
    convertVideo(tools, input, settings, dir, signal, () => undefined),
    { code: "EEXIST" },
  );
  now.mock.restore();
  assert.equal(await readFile(collision, "utf8"), "existing");
  await assert.rejects(
    convertVideo(tools, bad, settings, dir, signal, () => undefined),
  );
  await assert.rejects(
    convertVideo(tools, input, settings, dir, signal, () => {
      controller.abort();
    }),
  );
  assert.ok(signal.aborted);
  assert.deepEqual(await readdir(dir), before);
});
