'use client'

import { useCallback, useState } from 'react'

/** Controlled/uncontrolled single-value state for the single-select mode. */
export function useSingleSelect(
  multiple: boolean,
  value: string | null | undefined,
  defaultValue: string | null | undefined,
  onValueChange: ((value: string | null) => void) | undefined,
) {
  const controlled = !multiple && value !== undefined
  const [internal, setInternal] = useState<string | null>(
    multiple ? null : (defaultValue ?? null),
  )
  const current = multiple ? null : controlled ? (value ?? null) : internal
  const select = useCallback(
    (next: string | null) => {
      if (!controlled) {
        setInternal(next)
      }
      onValueChange?.(next)
    },
    [controlled, onValueChange],
  )
  return { value: current, select }
}
