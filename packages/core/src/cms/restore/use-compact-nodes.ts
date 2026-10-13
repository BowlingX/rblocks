'use client'

import { useMemo } from 'react'

/** Drops the null entries of a GraphQL list. */
export function compactNodes<T>(
  nodes: ReadonlyArray<T | null> | null | undefined,
) {
  return (nodes ?? []).filter((node): node is T => node !== null)
}

/** Memoized {@link compactNodes} for a GraphQL connection's nullable `nodes` array. */
export function useCompactNodes<T>(
  nodes: ReadonlyArray<T | null> | null | undefined,
) {
  return useMemo(() => compactNodes(nodes), [nodes])
}
