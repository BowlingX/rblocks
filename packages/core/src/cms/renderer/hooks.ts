'use client'

import { useCallback, useRef, useSyncExternalStore } from 'react'

import type { NodeData, PageDocument, SchemaRegistry } from '../document.js'
import type { NodeExternalData } from '../external-data/index.js'

import { useRendererContext } from './context.js'

export function useNode<T extends SchemaRegistry>(
  doc: PageDocument<T> | null | undefined,
  nodeId?: string | null,
) {
  const cacheRef = useRef<{
    node: NodeData | null
    version: number
    nodeId: string | null | undefined
    doc: PageDocument<T> | null | undefined
  }>({
    node: null,
    version: -1,
    nodeId: undefined,
    doc: null,
  })
  const versionRef = useRef(0)

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!doc || !nodeId) {
        return () => {}
      }

      const wrappedCallback = () => {
        versionRef.current++
        callback()
      }
      doc.tree.observeNode(nodeId, wrappedCallback)
      versionRef.current++
      return () => {
        doc.tree.unobserveNode(nodeId, wrappedCallback)
      }
    },
    [doc, nodeId],
  )

  const getSnapshot = useCallback(() => {
    if (cacheRef.current.nodeId !== nodeId || cacheRef.current.doc !== doc) {
      cacheRef.current = { node: null, version: -1, nodeId, doc }
      versionRef.current = 0
    }

    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.node
    }

    const node = doc && nodeId ? doc.getNode(nodeId) : null

    cacheRef.current = { node, version: versionRef.current, nodeId, doc }
    return node
  }, [doc, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function useChildren<T extends SchemaRegistry>(
  doc: PageDocument<T>,
  nodeId: string,
) {
  const cacheRef = useRef<{
    children: string[]
    version: number
    doc: PageDocument<T> | null
    nodeId: string | null
  }>({
    children: [],
    version: -1,
    doc: null,
    nodeId: null,
  })
  const versionRef = useRef(0)

  const subscribe = useCallback(
    (callback: () => void) => {
      const wrappedCallback = () => {
        versionRef.current++
        callback()
      }
      doc.tree.observeChildren(nodeId, wrappedCallback)
      versionRef.current++
      return () => doc.tree.unobserveChildren(nodeId, wrappedCallback)
    },
    [doc, nodeId],
  )

  const getSnapshot = useCallback(() => {
    if (cacheRef.current.doc !== doc || cacheRef.current.nodeId !== nodeId) {
      cacheRef.current = { children: [], version: -1, doc, nodeId }
      versionRef.current = 0
    }

    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.children
    }

    const children = doc.getChildren(nodeId)
    const previous = cacheRef.current.children
    const unchanged =
      previous.length === children.length &&
      previous.every((id, index) => id === children[index])

    cacheRef.current = {
      children: unchanged ? previous : children,
      version: versionRef.current,
      doc,
      nodeId,
    }
    return cacheRef.current.children
  }, [doc, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function useNodeExternalData(nodeId: string) {
  const { externalDataStore } = useRendererContext()
  const cacheRef = useRef<{
    data: NodeExternalData | undefined
    version: number
  }>({ data: undefined, version: -1 })
  const versionRef = useRef(0)

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!externalDataStore) return () => {}
      const unsubscribe = externalDataStore.subscribe(nodeId, () => {
        versionRef.current++
        callback()
      })
      versionRef.current++
      return unsubscribe
    },
    [externalDataStore, nodeId],
  )

  const getSnapshot = useCallback(() => {
    if (!externalDataStore) return
    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.data
    }
    const data = externalDataStore.getNodeExternalData(nodeId)
    cacheRef.current = { data, version: versionRef.current }
    return data
  }, [externalDataStore, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
