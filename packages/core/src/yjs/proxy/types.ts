import type { JSONContent } from '@tiptap/core'
import type * as Y from 'yjs'

import type { FragmentSnapshot } from './fragment-registry.js'
import type { RichTextRenderer } from './richtext.js'

export interface ProxyConfig {
  doc: Y.Doc
  richTextRenderer?: RichTextRenderer
}

/**
 * Threading context used by the proxy factories. Carries `ProxyConfig` plus a
 * `materialize` callback so factories can hand off Y.Map/Y.Array/Y.XmlFragment
 * children without importing each other (which would create a module cycle).
 */
export interface MaterializeContext extends ProxyConfig {
  materialize: (value: unknown) => unknown
}

interface YMapProxyMethods<T extends Record<string, unknown>> {
  toJSON(): T
}

interface YArrayProxyMethods<T> {
  toJSON(): T[]
}

/** A proxied Y.Map with additional methods */
export type YMapProxy<T extends Record<string, unknown>> = T &
  YMapProxyMethods<T>

/** A proxied Y.Array with additional methods */
export type YArrayProxy<T> = T[] & YArrayProxyMethods<T>

export interface ConversionContext {
  pendingFragments: Array<{
    fragment: Y.XmlFragment
    json: JSONContent
  }>
  pendingFragmentClones?: Array<{
    fragment: Y.XmlFragment
    snapshot: FragmentSnapshot
  }>
  pendingIdReassignments?: Array<{
    fragment: Y.XmlFragment
    newId: string
  }>
}
