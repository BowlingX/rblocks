'use client'

import { useEffect } from 'react'

import { useEditorStore } from './editor-store-context.js'
import { useNodeSelectionStart } from './use-node-selection-start.js'

/** Calls `onRequest` when a node selection starts or the add-component popover is requested; both live in the outline. */
export function useOutlineRequests(onRequest: () => void) {
  useNodeSelectionStart(onRequest)
  const addComponentRequested = useEditorStore((s) => s.addComponent != null)
  useEffect(() => {
    if (addComponentRequested) onRequest()
  }, [addComponentRequested, onRequest])
}
