'use client'

import { type RefObject, useCallback, useEffect } from 'react'

import type { BlockItem } from '#tiptap/block-catalog'

import type { SlashKeyHandler, SlashRange } from './slash-trigger.js'

const AUTO_DISMISS_QUERY_LENGTH = 3

interface UseSlashMenuKeyboardParams {
  /** Written by this hook; the trigger plugin reads it via its handler getter. */
  handlerRef: RefObject<SlashKeyHandler | null>
  active: boolean
  /** How many blocks `query` finds. */
  count: number
  query: string | null
  /** Takes the keys of the list. */
  handleKey: (key: string, onPick: (item: BlockItem) => void) => boolean
  onExecute: (item: BlockItem, range: SlashRange) => void
  onDismiss: () => void
}

export function useSlashMenuKeyboard({
  handlerRef,
  active,
  count,
  query,
  handleKey,
  onExecute,
  onDismiss,
}: UseSlashMenuKeyboardParams) {
  const handleKeyDown = useCallback<SlashKeyHandler>(
    (event, range) => {
      if (event.key !== 'Escape') {
        return handleKey(event.key, (item) => onExecute(item, range))
      }
      onDismiss()
      return true
    },
    [handleKey, onExecute, onDismiss],
  )

  useEffect(() => {
    handlerRef.current = handleKeyDown
  }, [handlerRef, handleKeyDown])

  useEffect(() => {
    if (!active || query === null) return
    if (query.length >= AUTO_DISMISS_QUERY_LENGTH && count === 0) onDismiss()
  }, [active, query, count, onDismiss])
}
