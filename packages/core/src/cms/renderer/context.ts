import { createContext, use } from 'react'

import type { PageDocument, SchemaRegistry } from '../document.js'
import type { ExternalDataStore } from '../external-data/index.js'
import type { ComponentRegistry } from './types.js'

export interface RendererContextValue<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>
  registry: ComponentRegistry<TRegistry>
  externalDataStore?: ExternalDataStore<TRegistry>
}

export const RendererContext =
  createContext<RendererContextValue<SchemaRegistry> | null>(null)

export function useRendererContext() {
  const ctx = use(RendererContext)
  if (!ctx) {
    throw new Error('useRendererContext must be used within PageRenderer')
  }
  return ctx
}
