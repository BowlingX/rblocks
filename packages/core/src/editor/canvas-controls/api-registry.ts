import type { EditorApiMethods } from '#schema'

export type EditorApiHandles = Map<string, Set<EditorApiMethods>>

export function registerApiHandle(
  handles: EditorApiHandles,
  nodeId: string,
  handle: EditorApiMethods,
) {
  let entry = handles.get(nodeId)
  if (!entry) {
    entry = new Set()
    handles.set(nodeId, entry)
  }
  entry.add(handle)
  return () => {
    if (handles.get(nodeId) !== entry) return
    entry.delete(handle)
    if (entry.size === 0) {
      handles.delete(nodeId)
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
        for (const handle of entry) {
          handle[method]?.(...args)
        }
      }
    },
  })
}
