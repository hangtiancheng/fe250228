import { constants } from 'node:fs'
import { access } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'

import { FuseV1Options, FuseVersion } from '@electron/fuses'
import type { MakerDebConfig } from '@electron-forge/maker-deb'
import { MakerDMG } from '@electron-forge/maker-dmg'
import { MakerRpm } from '@electron-forge/maker-rpm'
import { MakerSnap } from '@electron-forge/maker-snap'
import { MakerSquirrel } from '@electron-forge/maker-squirrel'
import { MakerZIP } from '@electron-forge/maker-zip'
import { FusesPlugin } from '@electron-forge/plugin-fuses'
import { VitePlugin } from '@electron-forge/plugin-vite'
import type { PublisherGitHubConfig } from '@electron-forge/publisher-github'
import type { ForgeConfig } from '@electron-forge/shared-types'
import type { MakerAppImageConfig } from '@reforged/maker-appimage'
import { manifest as ffmpegManifest, platformKey as ffmpegPlatformKey } from '@seankit/ffmpeg'
import { manifest as ffprobeManifest, platformKey as ffprobePlatformKey } from '@seankit/ffprobe'
import electronChecksums from 'electron/checksums.json' with { type: 'json' }

const linuxIcon = 'resources/icon.png'

export default {
  packagerConfig: {
    appBundleId: 'com.github.hangtiancheng.fe250228',
    executableName: 'fe250228',
    icon: 'resources/icon',
    download: { checksums: electronChecksums },
    asar: { unpack: '**/{ffmpeg,ffmpeg.exe,ffprobe,ffprobe.exe}' },
    // Ad hoc signing seals the finished bundle without a Developer ID certificate.
    osxSign: {
      identity: '-',
      identityValidation: false,
      preAutoEntitlements: false,
      optionsForFile: () => ({ hardenedRuntime: false }),
      continueOnError: false
    },
    extendInfo: {
      NSDocumentsFolderUsageDescription:
        "Application requests access to the user's Documents folder.",
      NSDownloadsFolderUsageDescription:
        "Application requests access to the user's Downloads folder."
    },
    // The Vite plugin's default filter excludes external runtime dependencies.
    ignore: (file) =>
      file.startsWith('/node_modules/.') ||
      !/^(?:\/(?:\.vite|node_modules|resources)(?:\/|$)|\/(?:package\.json|LICENSE)$|$)/.test(file)
  },
  hooks: {
    async packageAfterPrune(_config, buildPath, _electronVersion, platform, arch) {
      const requireFromApp = createRequire(join(buildPath, 'package.json'))
      for (const [manifest, platformKey] of [
        [ffmpegManifest, ffmpegPlatformKey],
        [ffprobeManifest, ffprobePlatformKey]
      ] as const) {
        const key = platformKey(platform, arch)
        if (!key) {
          throw new Error(`Unsupported platform for ${manifest.tool}: ${platform}-${arch}`)
        }
        const entry = manifest.platforms[key]
        try {
          const wrapper = requireFromApp.resolve(`@seankit/${manifest.tool}/package.json`)
          const binaryPath = createRequire(wrapper).resolve(`${entry.package}/${entry.binary}`)
          await access(binaryPath, platform === 'win32' ? constants.F_OK : constants.X_OK)
        } catch (cause) {
          throw new Error(
            `Missing executable ${entry.binary} for ${platform}-${arch}. Install dependencies on the target platform and architecture before packaging.`,
            { cause }
          )
        }
      }
    }
  },
  makers: [
    new MakerDMG({}),
    new MakerZIP({}, ['darwin']),
    new MakerSquirrel({ setupIcon: 'resources/icon.ico' }),
    {
      name: '@electron-forge/maker-deb',
      config: { options: { categories: ['Utility'], icon: linuxIcon } } satisfies MakerDebConfig
    },
    // new MakerDeb({}),
    new MakerRpm({ options: { categories: ['Utility'], icon: linuxIcon } }),
    new MakerSnap({ icon: linuxIcon }),
    {
      name: '@reforged/maker-appimage',
      platforms: ['linux'],
      config: {
        options: { categories: ['Utility'], icon: 'resources/icon.svg' }
      } satisfies MakerAppImageConfig
    }
  ],
  publishers: [
    {
      name: '@electron-forge/publisher-github',
      config: {
        repository: { owner: 'hangtiancheng', name: 'fe250228' },
        authToken: process.env.GITHUB_TOKEN || process.env.GH_TOKEN
      } satisfies PublisherGitHubConfig
    }
  ],
  plugins: [
    new VitePlugin({
      build: [
        { entry: 'src/main/index.ts', config: 'vite.main.config.ts', target: 'main' },
        { entry: 'src/preload/index.ts', config: 'vite.preload.config.ts', target: 'preload' }
      ],
      renderer: [{ name: 'main_window', config: 'vite.renderer.config.ts' }]
    }),
    new FusesPlugin({
      version: FuseVersion.V1,
      // 使得 ELECTRON_RUN_AS_NODE 环境变量失效, 否则攻击者可以将 app 可执行文件作为 Node 解释器跑任意 JS (living off the land 攻击)
      [FuseV1Options.RunAsNode]: false,
      // 用 OS 级密钥加密磁盘上的 Cookie 数据库, 默认 Chromium 明文存储 Cookie
      [FuseV1Options.EnableCookieEncryption]: true,
      // 不再读取 NODE_OPTIONS 和 NODE_EXTRA_CA_CERTS, 防止通过环境变量注入 --loader/--require 等参数或者自定义 CA 证书劫持 Node 解释器
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      // 忽略 --inspect, --inspect-brk 等调试参数, 同时 SIGUSR1 也不会启动主进程调试器
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      // 加载 app.asar 时校验哈希, 防止 asar 被替换/修改
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      // 默认 Electron 按 app.asar -> app/ -> default_app.asar 顺序查找 app 代码, 开启后只从 app.asar 加载，防止放一个明文 app/ 目录替换
      [FuseV1Options.OnlyLoadAppFromAsar]: true
    })
  ]
} satisfies ForgeConfig
