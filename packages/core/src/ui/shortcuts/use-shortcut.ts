'use client'

import {
  type HotkeyChord,
  matchesKeyboardEvent,
  useHotkeys,
} from '@tanstack/react-hotkeys'

import { isTypeaheadFocus } from '#utils/is-editing-text.js'

import type { ShortcutDefinition } from './catalog.js'

/** The shortcut's primary binding followed by its alternates. */
export const bindingsOf = (
  shortcut: ShortcutDefinition,
): readonly HotkeyChord[] => [shortcut.keys, ...(shortcut.alternates ?? [])]

/** Whether `event` presses one of the shortcut's bindings, for listeners TanStack cannot own (e.g. inside iframes). */
export function matchesShortcut(
  shortcut: ShortcutDefinition,
  event: KeyboardEvent,
) {
  return bindingsOf(shortcut).some((hotkey) =>
    matchesKeyboardEvent(event, hotkey),
  )
}

export interface ShortcutBinding {
  shortcut: ShortcutDefinition
  /** Runs on a matching key press; returning `false` leaves the event to other listeners */
  run: (event: KeyboardEvent) => boolean | void
}

const isTypedCharacter = (event: KeyboardEvent) =>
  event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey

function handle(event: KeyboardEvent, run: ShortcutBinding['run']) {
  if (event.defaultPrevented) return
  if (isTypedCharacter(event) && isTypeaheadFocus()) return
  if (run(event) !== false) event.preventDefault()
}

/**
 * Binds catalog shortcuts. Key presses in text fields, typed characters in
 * typeahead widgets and events another listener handled are ignored; the
 * default is prevented only when a binding acts.
 */
export function useShortcuts(
  bindings: readonly ShortcutBinding[],
  { enabled = true }: { enabled?: boolean } = {},
) {
  useHotkeys(
    bindings.flatMap(({ shortcut, run }) =>
      bindingsOf(shortcut).map((hotkey) => ({
        hotkey,
        callback: (event: KeyboardEvent) => handle(event, run),
      })),
    ),
    {
      enabled,
      ignoreInputs: true,
      preventDefault: false,
      stopPropagation: false,
      conflictBehavior: 'allow',
    },
  )
}

export function useShortcut(
  shortcut: ShortcutDefinition,
  run: ShortcutBinding['run'],
  options?: { enabled?: boolean },
) {
  useShortcuts([{ shortcut, run }], options)
}
