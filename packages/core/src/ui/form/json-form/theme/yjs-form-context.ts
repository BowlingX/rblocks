import { createContext, use } from 'react'

import type { FieldPathList } from '@rjsf/utils'

import type { RichText, YArrayProxy } from '#yjs'

/**
 * Context value for providing Y.js access to form widgets.
 * This allows richtext widgets to access the Y.XmlFragment directly
 * for real-time collaboration support.
 */
export interface YjsFormContextValue {
  /**
   * Get a RichText wrapper for a field path.
   * Returns the RichText wrapper if the field has an XmlFragment,
   * or null if the field doesn't exist or isn't a fragment.
   */
  getRichText: (fieldPath: string) => RichText | null
  /**
   * Resolve a Yjs-backed list proxy at a field path, or null when the path
   * does not point at a proxied list.
   */
  getList: (path: ReadonlyArray<string | number>) => YArrayProxy<unknown> | null
  /**
   * When true, structural array operations must fall back to plain RJSF
   * handlers (e.g. while unsaved invalid form state is pending).
   */
  deferStructural: boolean
  /** Records the data path a field id stands for; returns the unregister call. */
  registerFieldPath?: (id: string, path: FieldPathList) => () => void
}

export const YjsFormContext = createContext<YjsFormContextValue | null>(null)

export function useYjsFormContext() {
  return use(YjsFormContext)
}
