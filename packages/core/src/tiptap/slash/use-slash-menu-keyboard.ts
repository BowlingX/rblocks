'use client'

import { type RefObject, useCallback, useEffect, useState } from 'react'

import type { SlashCommand } from './slash-commands.js'
import type { SlashKeyHandler, SlashRange } from './slash-trigger.js'

const AUTO_DISMISS_QUERY_LENGTH = 3

interface UseSlashMenuKeyboardParams {
  /** Written by this hook; the trigger plugin reads it via its handler getter. */
  handlerRef: RefObject<SlashKeyHandler | null>
  active: boolean
  filtered: readonly SlashCommand[]
  sessionFrom: number | null
  query: string | null
  onExecute: (command: SlashCommand, range: SlashRange) => void
  onDismiss: () => void
}

export function useSlashMenuKeyboard({
  handlerRef,
  active,
  filtered,
  sessionFrom,
  query,
  onExecute,
  onDismiss,
}: UseSlashMenuKeyboardParams) {
  const [highlightIndex, setHighlightIndex] = useState(0)
  const [session, setSession] = useState({ sessionFrom, query })
  if (session.sessionFrom !== sessionFrom || session.query !== query) {
    setSession({ sessionFrom, query })
    setHighlightIndex(0)
  }
  const activeIndex = Math.min(highlightIndex, Math.max(filtered.length - 1, 0))

  const handleKeyDown = useCallback<SlashKeyHandler>(
    (event, range) => {
      switch (event.key) {
        case 'ArrowDown':
        case 'ArrowUp': {
          if (filtered.length === 0) return false
          const delta = event.key === 'ArrowDown' ? 1 : -1
          setHighlightIndex(
            (activeIndex + delta + filtered.length) % filtered.length,
          )
          return true
        }
        case 'Enter': {
          const command = filtered[activeIndex]
          if (!command) return false
          onExecute(command, range)
          return true
        }
        case 'Escape': {
          onDismiss()
          return true
        }
        default:
          return false
      }
    },
    [filtered, activeIndex, onExecute, onDismiss],
  )

  useEffect(() => {
    handlerRef.current = handleKeyDown
  }, [handlerRef, handleKeyDown])

  useEffect(() => {
    if (!active || query === null) return
    if (query.length >= AUTO_DISMISS_QUERY_LENGTH && filtered.length === 0) {
      onDismiss()
    }
  }, [active, query, filtered.length, onDismiss])

  return { activeIndex, setHighlightIndex }
}
