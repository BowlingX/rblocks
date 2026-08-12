'use client'

import { useEffect } from 'react'

import { useEditorStoreApi } from '../editor-store-context.js'

export function SelectNodeOnMount({ nodeId }: { nodeId: string }) {
  const store = useEditorStoreApi()
  useEffect(() => {
    store.setState({ selectedNodeId: nodeId })
  }, [store, nodeId])
  return null
}
