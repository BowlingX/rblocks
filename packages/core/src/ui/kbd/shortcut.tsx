'use client'

import {
  type ComponentProps,
  type ReactNode,
  useSyncExternalStore,
} from 'react'

import {
  detectPlatform,
  formatForDisplay,
  type HotkeyChord,
} from '@tanstack/react-hotkeys'
import {
  ArrowBigUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowRightToLine,
  ArrowUp,
  ChevronUp,
  Command,
  CornerDownLeft,
  Delete,
  Option,
} from 'lucide-react'

import { VisuallyHidden } from '#ui/visually-hidden'

import { Kbd, KbdGroup } from './kbd.js'
import styles from './styles.module.css'

type Platform = ReturnType<typeof detectPlatform>

const namedKeys = {
  Backspace: 'Backspace',
  Delete: 'Del',
  Enter: 'Enter',
  Space: 'Space',
  Tab: 'Tab',
}

const keyLabels: Record<Platform, Record<string, string>> = {
  mac: { Space: 'Space' },
  windows: namedKeys,
  linux: namedKeys,
}

const keyIcons: Record<string, ReactNode> = {
  '⌘': <Command />,
  '⇧': <ArrowBigUp />,
  '⌥': <Option />,
  '⌃': <ChevronUp />,
  '⌫': <Delete />,
  '⌦': <Delete className={styles['mirrored']} />,
  '↵': <CornerDownLeft />,
  '⇥': <ArrowRightToLine />,
  '↑': <ArrowUp />,
  '↓': <ArrowDown />,
  '←': <ArrowLeft />,
  '→': <ArrowRight />,
}

function KeyCap({ label }: { label: string }) {
  const icon = keyIcons[label]
  if (!icon) return <Kbd>{label}</Kbd>
  return (
    <Kbd>
      {icon}
      <VisuallyHidden>{label}</VisuallyHidden>
    </Kbd>
  )
}

const subscribe = () => () => {}

function usePlatform() {
  return useSyncExternalStore<Platform>(subscribe, detectPlatform, () => 'mac')
}

export interface ShortcutProps extends ComponentProps<'kbd'> {
  /** Key combination in TanStack Hotkeys syntax; `Mod` is ⌘ on macOS and Ctrl elsewhere */
  keys: HotkeyChord
}

/** A key combination drawn with the symbols (macOS) or key names (Windows, Linux) of the viewer's platform; symbol keys render as icons. */
export function Shortcut({ keys, ...rest }: ShortcutProps) {
  const platform = usePlatform()
  const parts = formatForDisplay(keys, {
    platform,
    parts: true,
    keyLabels: keyLabels[platform],
  })
  return (
    <KbdGroup {...rest}>
      {parts.map((part) => (
        <KeyCap key={part} label={part} />
      ))}
    </KbdGroup>
  )
}
