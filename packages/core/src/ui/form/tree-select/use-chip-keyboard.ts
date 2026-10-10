'use client'

import { type KeyboardEvent, type RefObject, useCallback } from 'react'

import { useDirection } from '@base-ui/react/direction-provider'

import {
  type ChipKeyAction,
  getChipKeyAction,
  getTriggerKeyAction,
} from './chip-keys.js'

interface UseChipKeyboardOptions {
  /** Ids of the rendered chips, in order. */
  chipIds: readonly string[]
  onRemove: (nodeId: string) => void
  /** False while disabled or read-only. */
  removable: boolean
  chipsRef: RefObject<HTMLElement | null>
  triggerRef: RefObject<HTMLElement | null>
}

/**
 * Combobox-style chip keyboard: only the value trigger is a tab stop, the
 * previous-arrow key moves into the chips, and Backspace or Delete removes one.
 */
export function useChipKeyboard({
  chipIds,
  onRemove,
  removable,
  chipsRef,
  triggerRef,
}: UseChipKeyboardOptions) {
  const direction = useDirection()

  const focusTarget = useCallback(
    (target: number | null) => {
      const element =
        target === null
          ? triggerRef.current
          : chipsRef.current?.children[target]
      if (element instanceof HTMLElement) element.focus()
    },
    [chipsRef, triggerRef],
  )

  const runAction = useCallback(
    (event: KeyboardEvent<HTMLElement>, action: ChipKeyAction | null) => {
      if (!action) return
      event.preventDefault()
      if (action.type === 'open') {
        triggerRef.current?.click()
        return
      }
      focusTarget(action.target)
      if (action.type === 'remove') onRemove(chipIds[action.index]!)
    },
    [chipIds, onRemove, focusTarget, triggerRef],
  )

  const handleTriggerKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) =>
      runAction(
        event,
        getTriggerKeyAction(event.key, chipIds.length, direction, removable),
      ),
    [runAction, chipIds.length, direction, removable],
  )

  const handleChipsKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const index = Array.prototype.indexOf.call(
        event.currentTarget.children,
        event.target,
      )
      if (index < 0) return
      runAction(
        event,
        getChipKeyAction(
          event.key,
          index,
          chipIds.length,
          direction,
          removable,
        ),
      )
    },
    [runAction, chipIds.length, direction, removable],
  )

  const removeChip = useCallback(
    (nodeId: string) => {
      focusTarget(null)
      onRemove(nodeId)
    },
    [onRemove, focusTarget],
  )

  return {
    handleTriggerKeyDown,
    handleChipsKeyDown,
    removeChip: removable ? removeChip : undefined,
  }
}
