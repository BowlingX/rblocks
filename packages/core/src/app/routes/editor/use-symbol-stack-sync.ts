'use client'

import { useCallback, useMemo } from 'react'

import { useNavigate, useParams } from 'react-router'

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu

function parseSymbolStack(splat: string | undefined): string[] {
  if (!splat) return []
  return splat
    .split('/')
    .map((segment) => segment.trim())
    .filter((segment) => UUID_RE.test(segment))
}

/**
 * Reads the symbol stack from the URL splat (`/documents/:documentTreeId/*`)
 * and returns a setter that navigates to the new URL when the stack changes.
 */
export function useSymbolStackSync(documentTreeId: string) {
  const params = useParams()
  const navigate = useNavigate()
  const splat = params['*']

  const symbolStack = useMemo(() => parseSymbolStack(splat), [splat])

  const setSymbolStack = useCallback(
    (next: string[]) => {
      const path =
        next.length === 0
          ? `/documents/${documentTreeId}`
          : `/documents/${documentTreeId}/${next.join('/')}`
      navigate(path)
    },
    [documentTreeId, navigate],
  )

  return { symbolStack, setSymbolStack }
}
