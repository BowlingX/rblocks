'use client'

import { useCallback, useState } from 'react'

import type { ImageTransform } from '#ui/image-editor'

import type { ImageEditValue } from './image-edit-value.js'

import { isSameEdit, normalizeAlt } from './image-edit-value.js'

/**
 * The dialog's working copy, committed once on Apply. The editor fires
 * `onValueCommit` on every toolbar click, which is not a persist boundary.
 */
export function useImageEditDraft(
  value: ImageEditValue,
  onApply: (value: ImageEditValue) => void,
  onOpenChange: (open: boolean) => void,
) {
  const [draft, setDraft] = useState(value)

  const setTransform = useCallback(
    (transform: ImageTransform) =>
      setDraft((current) => ({ ...current, transform })),
    [],
  )
  const setPriority = useCallback(
    (priority: boolean) => setDraft((current) => ({ ...current, priority })),
    [],
  )
  const setAlt = useCallback(
    (alt: string) => setDraft((current) => ({ ...current, alt })),
    [],
  )
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange])
  const apply = useCallback(() => {
    const next = { ...draft, alt: normalizeAlt(draft.alt ?? '') }
    if (!isSameEdit(next, value)) onApply(next)
    onOpenChange(false)
  }, [draft, value, onApply, onOpenChange])

  return { draft, setAlt, setTransform, setPriority, cancel, apply }
}
