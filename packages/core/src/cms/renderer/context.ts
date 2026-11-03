import { createContext, use } from 'react'

import type { EditorApiMethods } from '#schema'

import type { PageDocument, SchemaRegistry } from '../document.js'
import type { ExternalDataStore } from '../external-data/index.js'
import type { RichTextActivation } from './rich-text-activation.js'
import type { ComponentRegistry } from './types.js'

export type RegisterEditorApi = (
  nodeId: string,
  handle: EditorApiMethods,
) => () => void

export type RegisterRenderError = (
  nodeId: string,
  details: string,
) => () => void

export interface RendererContextValue<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>
  registry: ComponentRegistry<TRegistry>
  externalDataStore?: ExternalDataStore<TRegistry>
  /** Symbol ids currently being rendered above this node, for cycle protection. */
  symbolPath?: readonly string[]
  /** True only inside the editor canvas; enables schema editor overrides. */
  editorMode?: boolean
  /** Supplied by the editor canvas so components can expose their editor api. */
  registerEditorApi?: RegisterEditorApi
  /** Supplied by the editor canvas so a node that failed to render can offer its error details. */
  registerRenderError?: RegisterRenderError
  /** Makes rich-text fields editable in place; without it they render read-only. */
  richTextActivation?: RichTextActivation
}

export const EMPTY_SYMBOL_PATH: readonly string[] = []

export function isInsideSymbol(symbolPath: readonly string[] | undefined) {
  return (symbolPath ?? EMPTY_SYMBOL_PATH).length > 1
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
