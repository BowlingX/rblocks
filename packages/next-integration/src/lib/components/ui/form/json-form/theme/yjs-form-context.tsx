'use client';

import { get } from 'es-toolkit/compat';
import { createContext, type ReactNode, use, useMemo } from 'react';
import type { RichText, YMapProxy } from '@/lib/yjs/proxy';

/**
 * Context value for providing Y.js access to form widgets.
 * This allows richtext widgets to access the Y.XmlFragment directly
 * for real-time collaboration support.
 */
export interface YjsFormContextValue {
  getRichText: (fieldPath: string) => RichText | null;
}

const YjsFormContext = createContext<YjsFormContextValue | null>(null);

export function useYjsFormContext(): YjsFormContextValue | null {
  return use(YjsFormContext);
}

export interface YjsFormProviderProps<
  T extends Record<string, unknown> = Record<string, unknown>,
> {
  children: ReactNode;
  /**
   * The Y.js proxy object containing the form data.
   * Should be a proxied Y.Map from the proxy system.
   */
  proxy: YMapProxy<T> | null;
}

/**
 * Provider for Y.js form context.
 * Wraps the JSONForm to provide richtext widgets with access to Y.XmlFragments.
 */
export function YjsFormProvider<T extends Record<string, unknown>>({
  children,
  proxy,
}: YjsFormProviderProps<T>) {
  const contextValue: YjsFormContextValue = useMemo(
    () => ({
      getRichText: (fieldPath: string): RichText | null => {
        if (!proxy) return null;

        return get(proxy, fieldPath) as RichText | null;
      },
    }),
    [proxy],
  );

  return <YjsFormContext value={contextValue}>{children}</YjsFormContext>;
}
