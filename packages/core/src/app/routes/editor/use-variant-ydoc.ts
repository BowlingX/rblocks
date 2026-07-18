'use client'

import { useEffect, useMemo, useRef } from 'react'

import * as Y from 'yjs'

import { scheduleAfterDomUpdate } from '#editor/utils.js'

export function useVariantYdoc(variantId: string) {
  const ydoc = useMemo(() => {
    void variantId
    return new Y.Doc()
  }, [variantId])

  const pendingDestroyRef = useRef<{ doc: Y.Doc; cancel: () => void } | null>(
    null,
  )
  useEffect(() => {
    if (pendingDestroyRef.current?.doc === ydoc) {
      pendingDestroyRef.current.cancel()
      pendingDestroyRef.current = null
    }
    return () => {
      pendingDestroyRef.current = {
        doc: ydoc,
        cancel: scheduleAfterDomUpdate(() => ydoc.destroy()),
      }
    }
  }, [ydoc])

  return ydoc
}
