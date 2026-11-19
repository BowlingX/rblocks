import type { PageDocument, SchemaRegistry } from '#cms'
import type { DocumentNavigationContextValue } from '#editor/document-navigation.jsx'
import type { RichTextEditingStore } from '#editor/richtext/richtext-store.js'
import type { EditorStore } from '#editor/store.js'

import { getSelectionInfo } from '#editor/selection.js'
import { getElementAtPoint } from '#editor/utils.js'

import { isOutsideCanvas } from './hit-test.js'
import { resolveRichTextEditTarget } from './richtext-detection.js'

function ignoresCanvasClick(state: EditorStore, e: MouseEvent) {
  return (
    isOutsideCanvas(e.target, state.canvasElement) ||
    state.isDragging ||
    state.isCanvasTransforming
  )
}

/** Selects the node under a click, or clears the selection when it is clicked again in the same frame. */
export function selectAtPoint(
  state: EditorStore,
  e: MouseEvent,
  docId?: string,
) {
  if (ignoresCanvasClick(state, e) || !state.transformedElementRef) return
  const result = getElementAtPoint(state, e.clientX, e.clientY, docId)

  // Toggle off on re-click, but allow selecting the same node in a different iframe.
  if (
    state.selectedNodeId === result?.nodeId &&
    state.selectedIframeId === result?.iframeId
  ) {
    return state.setSelected(null)
  }
  const info = result && getSelectionInfo(state, result.iframeId, result.nodeId)
  state.setSelected(info ?? null)
}

/** Opens a symbol instance's symbol, or starts editing the rich text under a double click. */
export function editAtPoint(
  state: EditorStore,
  richText: RichTextEditingStore,
  doc: PageDocument<SchemaRegistry> | null | undefined,
  navigation: DocumentNavigationContextValue | null,
  e: MouseEvent,
) {
  if (!doc || richText.isEditing || ignoresCanvasClick(state, e)) return
  const result = getElementAtPoint(state, e.clientX, e.clientY, doc.ydoc.guid)
  if (!result) return

  if (result.isSymbol && result.symbolRefId && navigation) {
    navigation.pushSymbol(result.symbolRefId)
    state.setSelected(null)
    state.setHovered(null)
    return
  }

  const target = resolveRichTextEditTarget(doc, result.hit)
  if (!target) return
  state.setSelected(null)
  state.setHovered(null)
  richText.startEditing(target)
}
