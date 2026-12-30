'use client'

import { type RefObject, useCallback, useEffect, useState } from 'react'

import type { BlockItem } from '#tiptap/block-catalog'

import type { SlashKeyHandler, SlashRange } from './slash-trigger.js'

const AUTO_DISMISS_QUERY_LENGTH = 3

interface UseSlashMenuKeyboardParams {
  /** Written by this hook; the trigger plugin reads it via its handler getter. */
  handlerRef: RefObject<SlashKeyHandler | null>
  active: boolean
  items: readonly BlockItem[]
  sessionFrom: number | null
  query: string | null
  onExecute: (item: BlockItem, range: SlashRange) => void
  onDismiss: () => void
}

export function useSlashMenuKeyboard({
  handlerRef,
  active,
  items,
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
  const activeIndex = Math.min(highlightIndex, Math.max(items.length - 1, 0))

  const handleKeyDown = useCallback<SlashKeyHandler>(
    (event, range) => {
      switch (event.key) {
        case 'ArrowDown':
        case 'ArrowUp': {
          if (items.length === 0) return false
          const delta = event.key === 'ArrowDown' ? 1 : -1
          setHighlightIndex((activeIndex + delta + items.length) % items.length)
          return true
        }
        case 'Enter': {
          const item = items[activeIndex]
          if (!item) return false
          onExecute(item, range)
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
    [items, activeIndex, onExecute, onDismiss],
  )

  useEffect(() => {
    handlerRef.current = handleKeyDown
  }, [handlerRef, handleKeyDown])

  useEffect(() => {
    if (!active || query === null) return
    if (query.length >= AUTO_DISMISS_QUERY_LENGTH && items.length === 0) {
      onDismiss()
    }
  }, [active, query, items.length, onDismiss])

  return { activeIndex, setHighlightIndex }
}
