'use client'

import { type ReactNode, useEffect, useMemo } from 'react'

import { ThemeProvider } from '#ui/theme'

import type { PageDocument, SchemaRegistry } from '../document.js'
import type { ExternalDataStore } from '../external-data/index.js'
import type { ComponentRegistry } from './types.js'

import { RendererContext, type RendererContextValue } from './context.js'
import { useChildren } from './hooks.js'
import { NodeRenderer } from './node-renderer.js'

export interface PageRendererProps<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>
  registry: ComponentRegistry<TRegistry>
  externalDataStore?: ExternalDataStore<TRegistry>
  /** Rendered in place of the root children when the document is empty. */
  emptyPlaceholder?: ReactNode
}

export function PageRenderer<TRegistry extends SchemaRegistry>({
  doc,
  registry,
  externalDataStore,
  emptyPlaceholder,
}: PageRendererProps<TRegistry>) {
  const contextValue = useMemo(
    () =>
      ({
        doc,
        registry,
        externalDataStore,
        symbolPath: [doc.documentId],
      }) as unknown as RendererContextValue<SchemaRegistry>,
    [doc, registry, externalDataStore],
  )

  useEffect(() => {
    if (!externalDataStore) return
    externalDataStore.fetchAll()
    return externalDataStore.observe()
  }, [externalDataStore])

  const rootChildren = useChildren(doc, 'root')

  return (
    <RendererContext.Provider value={contextValue}>
      {rootChildren.length === 0
        ? emptyPlaceholder && <ThemeProvider>{emptyPlaceholder}</ThemeProvider>
        : rootChildren.map((nodeId) => (
            <NodeRenderer key={nodeId} nodeId={nodeId} />
          ))}
    </RendererContext.Provider>
  )
}
