import type { EditorApiMethods } from '#schema'

import { addToSetMap, removeFromSetMap } from '#utils/set-map.js'

export type EditorApiHandles = Map<string, Set<EditorApiMethods>>

export function registerApiHandle<T>(
  handles: Map<string, Set<T>>,
  nodeId: string,
  handle: T,
) {
  const entry = addToSetMap(handles, nodeId, handle)
  return () => {
    if (handles.get(nodeId) === entry) {
      removeFromSetMap(handles, nodeId, handle)
    }
  }
}

export function createApiFanout(handles: EditorApiHandles, nodeId: string) {
  return new Proxy({} as EditorApiMethods, {
    get(_target, method) {
      if (typeof method !== 'string') return
      return (...args: never[]) => {
        const entry = handles.get(nodeId)
        if (!entry || entry.size === 0) {
          console.warn(
            `Editor api method "${method}" called for node "${nodeId}" but no canvas instance registered a handle.`,
          )
          return
        }
        return Array.from(entry, (handle) => handle[method]?.(...args))[0]
      }
    },
  })
}
