import type { JSONContent } from '@tiptap/core'
import type * as Y from 'yjs'

import type { FragmentSnapshot } from './fragment-registry.js'
import type { RichTextRenderer } from './richtext.js'

export interface ProxyConfig {
  doc: Y.Doc
  richTextRenderer?: RichTextRenderer
}

/**
 * Internal config used by the proxy factories. Adds a `fromYjs` materializer
 * so the factories can hand off Y.Map/Y.Array/Y.XmlFragment children without
 * importing each other (which would create a module cycle).
 */
export interface InternalProxyConfig extends ProxyConfig {
  fromYjs: (value: unknown) => unknown
}

/** Methods added by the Y.Map proxy */
export interface YMapProxyMethods<T extends Record<string, unknown>> {
  toJSON(): T
}

/** Methods added by the Y.Array proxy */
export interface YArrayProxyMethods<T> {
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
