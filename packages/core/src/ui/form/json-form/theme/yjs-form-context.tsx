'use client'

import { type ReactNode, createContext, use, useMemo } from 'react'

import { get } from 'es-toolkit/compat'

import {
  type RichText,
  type YArrayProxy,
  type YMapProxy,
  getYTarget,
  isRichText,
} from '#yjs'

import { OwnNodeContextBoundary } from './nested-form-marker.js'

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
}

export const YjsFormContext = createContext<YjsFormContextValue | null>(null)

export function useYjsFormContext() {
  return use(YjsFormContext)
}

export interface YjsFormProviderProps<
  T extends Record<string, unknown> = Record<string, unknown>,
> {
  children: ReactNode
  /**
   * The Y.js proxy object containing the form data.
   * Should be a proxied Y.Map from the proxy system.
   */
  proxy: YMapProxy<T> | null
  /**
   * Forces structural array operations back onto the plain RJSF handlers,
   * e.g. while invalid form state is pending and must not reach Yjs.
   */
  deferStructural?: boolean
}

/**
 * Provider for Y.js form context.
 * Wraps the JSONForm to provide richtext widgets with access to Y.XmlFragments.
 */
export function YjsFormProvider<T extends Record<string, unknown>>({
  children,
  proxy,
  deferStructural = false,
}: YjsFormProviderProps<T>) {
  const contextValue: YjsFormContextValue = useMemo(
    () => ({
      getRichText: (fieldPath: string) => {
        if (!proxy) return null

        const value = get(proxy, fieldPath)
        if (isRichText(value)) {
          return value
        }
        return null
      },
      getList: (path: ReadonlyArray<string | number>) => {
        if (!proxy || path.length === 0) return null

        const value = get(proxy, path as (string | number)[])
        if (Array.isArray(value) && getYTarget(value)) {
          return value as YArrayProxy<unknown>
        }
        return null
      },
      deferStructural,
    }),
    [proxy, deferStructural],
  )

  return (
    <YjsFormContext value={contextValue}>
      <OwnNodeContextBoundary>{children}</OwnNodeContextBoundary>
    </YjsFormContext>
  )
}
