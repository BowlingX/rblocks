'use client'

import { useCallback, useState } from 'react'

import type { ImageTransform } from '#ui/image-editor'

import type { ImageEditValue } from './image-edit-value.js'

import {
  isSameEdit,
  normalizeAlt,
  normalizeCaption,
} from './image-edit-value.js'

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

  const patch = useCallback(
    (next: Partial<ImageEditValue>) =>
      setDraft((current) => ({ ...current, ...next })),
    [],
  )
  const setTransform = useCallback(
    (transform: ImageTransform) => patch({ transform }),
    [patch],
  )
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange])
  const apply = useCallback(() => {
    const next = {
      ...draft,
      alt: normalizeAlt(draft.alt ?? ''),
      caption: normalizeCaption(draft.caption),
    }
    if (!isSameEdit(next, value)) onApply(next)
    onOpenChange(false)
  }, [draft, value, onApply, onOpenChange])

  return { draft, patch, setTransform, cancel, apply }
}
