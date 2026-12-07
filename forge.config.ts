import { join } from "node:path";

import { FuseV1Options, FuseVersion } from "@electron/fuses";
import type { MakerDebConfig } from "@electron-forge/maker-deb";
import { MakerDMG } from "@electron-forge/maker-dmg";
import { MakerRpm } from "@electron-forge/maker-rpm";
import { MakerSnap } from "@electron-forge/maker-snap";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { VitePlugin } from "@electron-forge/plugin-vite";
import type { PublisherGitHubConfig } from "@electron-forge/publisher-github";
import type { ForgeConfig } from "@electron-forge/shared-types";
import type { MakerAppImageConfig } from "@reforged/maker-appimage";
import electronChecksums from "electron/checksums.json" with { type: "json" };

import { bundleFfmpeg, prepareFfmpeg } from "./scripts/ffmpeg.mts";

const linuxIcon = "resources/icon.png";

export default {
  packagerConfig: {
    appBundleId: "com.github.hangtiancheng.fe250228",
    executableName: "fe250228",
    icon: "resources/icon",
    download: { checksums: electronChecksums },
    asar: { unpack: "**/{ffmpeg,ffmpeg.exe,ffprobe,ffprobe.exe}" },
    // Ad hoc signing seals the finished bundle without a Developer ID certificate.
    osxSign: {
      identity: "-",
      identityValidation: false,
      preAutoEntitlements: false,
      optionsForFile: () => ({ hardenedRuntime: false }),
      continueOnError: false,
    },
    extendInfo: {
      NSDocumentsFolderUsageDescription:
        "Application requests access to the user's Documents folder.",
      NSDownloadsFolderUsageDescription:
        "Application requests access to the user's Downloads folder.",
    },
    // The Vite plugin's default filter excludes external runtime dependencies.
    ignore: (file) =>
      file.startsWith("/node_modules/.") ||
      !/^(?:\/(?:\.vite|node_modules|resources)(?:\/|$)|\/(?:package\.json|LICENSE)$|$)/.test(
        file,
      ),
  },
  hooks: {
    async preStart() {
      await prepareFfmpeg();
    },
    async packageAfterPrune(
      _config,
      buildPath,
      _electronVersion,
      platform,
      arch,
    ) {
      await bundleFfmpeg(join(buildPath, "ffmpeg"), platform, arch);
    },
  },
  makers: [
    new MakerDMG({}),
    new MakerZIP({}, ["darwin"]),
    new MakerSquirrel({ setupIcon: "resources/icon.ico" }),
    {
      name: "@electron-forge/maker-deb",
      config: {
        options: { categories: ["Utility"], icon: linuxIcon },
      } satisfies MakerDebConfig,
    },
    // new MakerDeb({}),
    new MakerRpm({ options: { categories: ["Utility"], icon: linuxIcon } }),
    new MakerSnap({ icon: linuxIcon }),
    {
      name: "@reforged/maker-appimage",
      platforms: ["linux"],
      config: {
        options: { categories: ["Utility"], icon: "resources/icon.svg" },
      } satisfies MakerAppImageConfig,
    },
  ],
  publishers: [
    {
      name: "@electron-forge/publisher-github",
      config: {
        repository: { owner: "hangtiancheng", name: "fe250228" },
        authToken: process.env.GITHUB_TOKEN || process.env.GH_TOKEN,
      } satisfies PublisherGitHubConfig,
    },
  ],
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: "src/main/index.ts",
          config: "vite.main.config.ts",
          target: "main",
        },
        {
          entry: "src/preload/index.ts",
          config: "vite.preload.config.ts",
          target: "preload",
        },
      ],
      renderer: [{ name: "main_window", config: "vite.renderer.config.ts" }],
    }),
    new FusesPlugin({
      version: FuseVersion.V1,
      // Disable ELECTRON_RUN_AS_NODE so the app binary cannot run as a Node.js interpreter.
      [FuseV1Options.RunAsNode]: false,
      // Encrypt the on-disk cookie store with operating system keys.
      [FuseV1Options.EnableCookieEncryption]: true,
      // Ignore NODE_OPTIONS and NODE_EXTRA_CA_CERTS from the environment.
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      // Disable Node.js inspector arguments and the SIGUSR1 inspector trigger.
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      // Verify the app.asar integrity hash when loading the archive.
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      // Load application code exclusively from app.asar.
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
} satisfies ForgeConfig;
