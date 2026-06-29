'use client'

import { useMemo } from 'react'

/** Memoized non-null filter for a GraphQL connection's nullable `nodes` array. */
export function useCompactNodes<T>(
  nodes: ReadonlyArray<T | null> | null | undefined,
): T[] {
  return useMemo(
    () => (nodes ?? []).filter((node): node is T => node !== null),
    [nodes],
  )
}
