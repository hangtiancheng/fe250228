import assert from "node:assert/strict";
import { basename, join } from "node:path";
import { test } from "node:test";

import sources from "../scripts/ffmpeg-sources.json" with { type: "json" };
import { prepareFfmpeg } from "../scripts/ffmpeg.ts";
import {
  ffmpegBinaryName,
  ffmpegCachePath,
  ffmpegPlatform,
  ffmpegTools,
  ffmpegVersion,
} from "../src/main/ffmpeg-paths.ts";
import { isFrameRate, isResolution } from "../src/shared/presets.ts";

await test("only bounded even dimensions are accepted", () => {
  for (const item of ["2x2", "1920x1080", "8192x8192"]) {
    assert.ok(isResolution(item));
  }
  for (const item of [
    "0x2",
    "01x2",
    "121x20",
    "2x8194",
    "640:480",
    "320x240\n",
    null,
    {},
    9,
  ]) {
    assert.equal(isResolution(item), false);
  }
});
await test("frame rate preserves thousandths and rejects non-finite values", () => {
  for (const item of [1, 23.976, 29.97, 59.94, 240]) {
    assert.ok(isFrameRate(item));
  }
  for (const item of [0, Infinity, NaN, 30.0001, "30", 241, null]) {
    assert.equal(isFrameRate(item), false);
  }
});
await test("every platform ships both pinned tools", async () => {
  assert.equal(ffmpegPlatform("win32", "arm64"), "win32-x64");
  assert.equal(
    ffmpegCachePath("app", "win32", "arm64"),
    join("app", ".cache", "ffmpeg", ffmpegVersion, "win32-x64"),
  );
  for (const [key, source] of Object.entries(sources)) {
    const names = source.archives.flatMap((archive) => {
      assert.match(archive.sha256, /^[a-f0-9]{64}$/);
      assert.ok(
        archive.url.startsWith("https://") &&
          archive.url.includes(ffmpegVersion),
      );
      return archive.files.map((file) => {
        assert.match(file.sha256, /^[a-f0-9]{64}$/);
        return basename(file.path);
      });
    });
    assert.deepEqual(
      names.sort(),
      ffmpegTools.map((tool) => ffmpegBinaryName(tool, key.split("-")[0])),
    );
  }
  await assert.rejects(prepareFfmpeg("unknown", "x64"), /No FFmpeg build/);
});
