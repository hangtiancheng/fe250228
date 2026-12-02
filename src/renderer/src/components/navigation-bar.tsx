import { FilmSlateIcon, MinusIcon, XIcon } from '@phosphor-icons/react'
import type { JSX } from 'react'

import { feedback } from '../feedback'

import { Button } from './ui/button'
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group'

interface NavigationBarProps {
  view: 'home' | 'settings'
  onNavigate: (view: 'home' | 'settings') => void
}

const links = [
  { key: 'home', label: '转码' },
  { key: 'settings', label: '高级设置' }
] as const

export default function NavigationBar({ view, onNavigate }: NavigationBarProps): JSX.Element {
  return (
    <header className="window-titlebar drag flex h-12 shrink-0 items-center gap-2.5 border-b border-border px-3 select-none">
      <div className="flex flex-1 items-center gap-2 whitespace-nowrap">
        <span className="flex size-6 items-center justify-center rounded-md bg-primary/30 text-primary-foreground">
          <FilmSlateIcon aria-hidden="true" weight="bold" className="size-3.5" />
        </span>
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
            <ToggleGroupItem key={link.key} value={link.key} className="aria-pressed:bg-accent">
              {link.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </nav>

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
