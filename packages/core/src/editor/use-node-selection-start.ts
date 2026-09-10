'use client'

import { useEffect, useRef } from 'react'

import { useEditorStore } from './editor-store-context.js'

export function useNodeSelectionStart(onStart: () => void) {
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const prevSelectedNodeIdRef = useRef(selectedNodeId)

  useEffect(() => {
    const prev = prevSelectedNodeIdRef.current
    prevSelectedNodeIdRef.current = selectedNodeId
    if (!prev && selectedNodeId) onStart()
  }, [selectedNodeId, onStart])
}
