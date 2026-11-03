import type { PageDocument, SchemaRegistry } from '#cms'

/** Calls `stopEditing` once the field no longer holds `fragment`, removed or replaced; watches nothing without a field or fragment. */
export function watchFragmentGone(
  doc: Pick<PageDocument<SchemaRegistry>, 'ydoc' | 'getRichTextFragment'>,
  nodeId: string | null,
  fieldPath: string | null,
  fragment: unknown,
  stopEditing: () => void,
) {
  if (!nodeId || !fieldPath || !fragment) return
  const { ydoc } = doc
  const check = () => {
    if (doc.getRichTextFragment(nodeId, fieldPath) !== fragment) {
      stopEditing()
    }
  }
  ydoc.on('afterTransaction', check)
  check()
  return () => ydoc.off('afterTransaction', check)
}
