import type { PreviewContext, PreviewDocumentInfo } from '#preview'

import type {
  CompletePreviewSelection,
  PreviewSelection,
} from './preview-selection-schema.js'

/** The selection the settings open with: the rendered variant while the session pins it, else the session's date, else automatic. */
export function initialSelection(
  context: PreviewContext,
  document: PreviewDocumentInfo | null,
): CompletePreviewSelection {
  if (document && context.variants.includes(document.variantId))
    return { mode: 'variant', variant: document.variantId }
  return context.at ? { mode: 'date', at: context.at } : { mode: 'automatic' }
}

/** Whether the session pins variants of documents other than `document`. */
export function pinsOtherDocuments(
  context: PreviewContext,
  document: PreviewDocumentInfo | null,
) {
  const own = new Set(document?.variants.map(({ id }) => id))
  return context.variants.some((id) => !own.has(id))
}

/** The fields the site's preview route reads from a settings submission. */
export function settingsFields(
  selection: PreviewSelection,
  documentId: string | undefined,
) {
  return {
    action: 'settings',
    mode: selection.mode,
    at: selection.mode === 'date' ? (selection.at ?? '') : '',
    documentId: documentId ?? '',
    variant: selection.mode === 'variant' ? (selection.variant ?? '') : '',
  }
}
