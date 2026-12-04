import { Dialog } from '@base-ui/react/dialog'
import {
  FilmSlateIcon,
  ListIcon,
  MagnifyingGlassIcon,
  MinusIcon,
  XIcon
} from '@phosphor-icons/react'
import { appCommands } from '@shared/app-commands'
import type { JSX } from 'react'

import { feedback } from '../feedback'

import { Button } from './ui/button'
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group'

interface NavigationBarProps {
  view: 'home' | 'settings'
  onNavigate: (view: 'home' | 'settings') => void
}

const links = ['home', 'settings'] as const

export default function NavigationBar({ view, onNavigate }: NavigationBarProps): JSX.Element {
  const { isMac } = window.electronApi
  const { label, key } = appCommands.commandPalette
  const shortcut = isMac ? `⌘${key}` : `Ctrl+${key}`

  return (
    <header className="window-titlebar drag flex h-12 shrink-0 items-center gap-2 border-b border-border px-3 select-none">
      <div className="flex flex-1 items-center gap-2 whitespace-nowrap">
        {isMac ? (
          <span className="flex size-6 items-center justify-center rounded-md bg-primary/30 text-primary-foreground">
            <FilmSlateIcon aria-hidden="true" weight="bold" className="size-3.5" />
          </span>
        ) : (
          <Button
            variant="ghost"
            size="icon-xs"
            className="no-drag bg-primary/30 text-primary-foreground"
            aria-label="应用菜单"
            aria-haspopup="menu"
            title="应用菜单"
            onClick={({ currentTarget }) => {
              const { left, bottom } = currentTarget.getBoundingClientRect()
              window.electronApi.showApplicationMenu(Math.round(left), Math.round(bottom))
            }}
          >
            <ListIcon aria-hidden="true" weight="bold" />
          </Button>
        )}
        <span className="text-sm font-semibold">视频转码</span>
      </div>

      <nav className="no-drag" aria-label="主导航">
        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={0}
          value={[view]}
          onValueChange={([next]) => {
            if (next === 'home' || next === 'settings') {
              onNavigate(next)
            }
          }}
        >
          {links.map((link) => (
            <ToggleGroupItem key={link} value={link} className="aria-pressed:bg-accent">
              {appCommands[link].label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </nav>

      <Dialog.Trigger
        render={<Button variant="ghost" size="icon-sm" />}
        className="no-drag text-muted-foreground"
        aria-label={label}
        aria-keyshortcuts={`${isMac ? 'Meta' : 'Control'}+${key}`}
        title={`${label}（${shortcut}）`}
      >
        <MagnifyingGlassIcon aria-hidden="true" weight="bold" />
      </Dialog.Trigger>

      <div className="no-drag flex items-center gap-0.5 border-l border-border pl-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground"
          aria-label="最小化窗口"
          title="最小化"
          onClick={() => {
            void window.electronApi.minimizeWindow().catch(() => {
              feedback.message.error('无法最小化窗口', 'window-control')
            })
          }}
        >
          <MinusIcon aria-hidden="true" weight="bold" className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"
          aria-label="关闭窗口"
          title="关闭"
          onClick={() => {
            void window.electronApi.closeWindow().catch(() => {
              feedback.message.error('无法关闭窗口', 'window-control')
            })
          }}
        >
          <XIcon aria-hidden="true" weight="bold" className="size-3.5" />
        </Button>
      </div>
    </header>
  )
}
