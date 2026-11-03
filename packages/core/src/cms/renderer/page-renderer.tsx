'use client'

import { type ReactNode, useEffect, useMemo } from 'react'

import { ThemeProvider } from '#ui/theme'

import type { PageDocument, SchemaRegistry } from '../document.js'
import type { ExternalDataStore } from '../external-data/index.js'
import type { RichTextActivation } from './rich-text-activation.js'
import type { ComponentRegistry } from './types.js'

import {
  RendererContext,
  type RegisterEditorApi,
  type RegisterRenderError,
  type RendererContextValue,
} from './context.js'
import { useChildren } from './hooks.js'
import { NodeRenderer } from './node-renderer.js'

export interface PageRendererProps<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>
  registry: ComponentRegistry<TRegistry>
  externalDataStore?: ExternalDataStore<TRegistry>
  /** Rendered in place of the root children when the document is empty. */
  emptyPlaceholder?: ReactNode
  /** True only inside the editor canvas; enables schema editor overrides. */
  editorMode?: boolean
  /** Supplied by the editor canvas so components can expose their editor api. */
  registerEditorApi?: RegisterEditorApi
  /** Supplied by the editor canvas so a node that failed to render can offer its error details. */
  registerRenderError?: RegisterRenderError
  /**
   * Makes rich-text fields editable in place, as `EditorPageRenderer` does on
   * the editor canvas; without it they render read-only. Keep it referentially
   * stable: its `Field` is the component type wrapping every field, so a new
   * object remounts their editors.
   */
  richTextActivation?: RichTextActivation
}

export function PageRenderer<TRegistry extends SchemaRegistry>({
  doc,
  registry,
  externalDataStore,
  emptyPlaceholder,
  editorMode,
  registerEditorApi,
  registerRenderError,
  richTextActivation,
}: PageRendererProps<TRegistry>) {
  const contextValue = useMemo(
    () =>
      ({
        doc,
        registry,
        externalDataStore,
        symbolPath: [doc.documentId],
        editorMode,
        registerEditorApi,
        registerRenderError,
        richTextActivation,
      }) as unknown as RendererContextValue<SchemaRegistry>,
    [
      doc,
      registry,
      externalDataStore,
      editorMode,
      registerEditorApi,
      registerRenderError,
      richTextActivation,
    ],
  )

  useEffect(() => {
    if (!externalDataStore) return
    externalDataStore.fetchAll()
    return externalDataStore.observe()
  }, [externalDataStore])

  const rootChildren = useChildren(doc, 'root')

  return (
    <RendererContext value={contextValue}>
      {rootChildren.length === 0
        ? emptyPlaceholder && <ThemeProvider>{emptyPlaceholder}</ThemeProvider>
        : rootChildren.map((nodeId) => (
            <NodeRenderer key={nodeId} nodeId={nodeId} />
          ))}
    </RendererContext>
  )
}
