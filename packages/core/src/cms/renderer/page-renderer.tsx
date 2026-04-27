'use client'

import { useEffect, useMemo } from 'react'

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
}

export function PageRenderer<TRegistry extends SchemaRegistry>({
  doc,
  registry,
  externalDataStore,
}: PageRendererProps<TRegistry>) {
  const contextValue = useMemo(
    () =>
      ({
        doc,
        registry,
        externalDataStore,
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
      {rootChildren.map((nodeId) => (
        <NodeRenderer key={nodeId} nodeId={nodeId} />
      ))}
    </RendererContext.Provider>
  )
}
