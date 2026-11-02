'use client'

import { useMemo } from 'react'

import * as Y from 'yjs'

import { useDeferredDestroy } from '#utils/use-deferred-destroy.js'

export function useVariantYdoc(variantId: string | null) {
  const ydoc = useMemo(() => (variantId ? new Y.Doc() : null), [variantId])
  useDeferredDestroy(ydoc)
  return ydoc
}
