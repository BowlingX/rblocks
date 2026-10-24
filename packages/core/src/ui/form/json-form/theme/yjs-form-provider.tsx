'use client'

import { type ReactNode, useMemo } from 'react'

import { get } from 'es-toolkit/compat'

import { type YArrayProxy, type YMapProxy, getYTarget, isRichText } from '#yjs'

import { OwnNodeContextBoundary } from './nested-form-marker.js'
import { YjsFormContext, type YjsFormContextValue } from './yjs-form-context.js'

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
  registerFieldPath?: YjsFormContextValue['registerFieldPath']
}

/**
 * Provider for Y.js form context.
 * Wraps the JSONForm to provide richtext widgets with access to Y.XmlFragments.
 */
export function YjsFormProvider<T extends Record<string, unknown>>({
  children,
  proxy,
  deferStructural = false,
  registerFieldPath,
}: YjsFormProviderProps<T>) {
  const contextValue: YjsFormContextValue = useMemo(() => {
    const valueAt = (path: ReadonlyArray<string | number>) =>
      proxy && path.length > 0 ? get(proxy, path) : undefined
    return {
      getRichText: (path) => {
        const value = valueAt(path)
        return isRichText(value) ? value : null
      },
      getList: (path) => {
        const value = valueAt(path)
        return Array.isArray(value) && getYTarget(value)
          ? (value as YArrayProxy<unknown>)
          : null
      },
      deferStructural,
      registerFieldPath,
    }
  }, [proxy, deferStructural, registerFieldPath])

  return (
    <YjsFormContext value={contextValue}>
      <OwnNodeContextBoundary>{children}</OwnNodeContextBoundary>
    </YjsFormContext>
  )
}
