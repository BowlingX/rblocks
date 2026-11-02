'use client'

import { useEffect } from 'react'

import { useSearchParams } from 'react-router'

import type { DocumentTarget } from '#app/document-session'

/** Rewrites the `v` search param to the variant that actually opened, e.g. after a stale or missing id fell back to the default. */
export function useVariantSearchParam(
  opened: DocumentTarget | null,
  requestedVariantId: string | null,
) {
  const [params, setParams] = useSearchParams()
  const openedVariantId = opened?.variantId ?? null

  useEffect(() => {
    if (!openedVariantId || openedVariantId === requestedVariantId) return
    const next = new URLSearchParams(params)
    next.set('v', openedVariantId)
    setParams(next, { replace: true })
  }, [openedVariantId, requestedVariantId, params, setParams])
}
