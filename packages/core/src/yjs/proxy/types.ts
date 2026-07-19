import type { JSONContent } from '@tiptap/core'
import type * as Y from 'yjs'

import type { RichTextRenderer } from './richtext.js'

/**
 * Synthetic property exposed on every list-container item proxy that returns
 * the item's stable container key. Consumers can use it as a stable React key
 * for array items, so editing or reordering a field does not force a remount of
 * the item subtree.
 */
export const ITEM_ID_KEY = '__id' as const

export interface ProxyConfig {
  doc: Y.Doc
  richTextRenderer?: RichTextRenderer
}

export interface MaterializeContext extends ProxyConfig {
  materialize: (value: unknown, itemId?: string) => unknown
}

interface YMapProxyMethods<T extends Record<string, unknown>> {
  toJSON(): T
}

interface YArrayProxyMethods<T> {
  toJSON(): T[]
  duplicateAt(index: number): void
  move(fromIndex: number, toIndex: number): void
}

export type YMapProxy<T extends Record<string, unknown>> = T &
  YMapProxyMethods<T>

export type YArrayProxy<T> = T[] & YArrayProxyMethods<T>

export interface ConversionContext {
  pendingFragments: Array<{
    fragment: Y.XmlFragment
    json: JSONContent
  }>
}
