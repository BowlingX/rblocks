import type { EditorApiMethods } from '#schema'

const handles = new Map<string, Set<EditorApiMethods>>()

export function registerEditorApiHandle(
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
    entry.delete(handle)
    if (entry.size === 0) {
      handles.delete(nodeId)
    }
  }
}

export function getEditorApiFanout(nodeId: string): EditorApiMethods {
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
