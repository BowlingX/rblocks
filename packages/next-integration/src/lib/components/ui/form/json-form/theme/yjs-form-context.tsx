'use client';

import { get } from 'es-toolkit/compat';
import { createContext, type ReactNode, use } from 'react';
import type { RichText, YMapProxy } from '@/lib/yjs/proxy';

// =============================================================================
// Y.js Form Context
// =============================================================================

/**
 * Context value for providing Y.js access to form widgets.
 * This allows richtext widgets to access the Y.XmlFragment directly
 * for real-time collaboration support.
 */
export interface YjsFormContextValue {
  /**
   * Get a RichText value by field path.
   * Returns the RichText wrapper which contains the Y.XmlFragment.
   */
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
  yjsProps: YMapProxy<T> | null;
}

/**
 * Provider for Y.js form context.
 * Wraps the JSONForm to provide richtext widgets with access to Y.XmlFragments.
 */
export function YjsFormProvider<T extends Record<string, unknown>>({
  children,
  yjsProps,
}: YjsFormProviderProps<T>) {
  const contextValue: YjsFormContextValue = {
    getRichText: (fieldPath: string) => {
      if (!yjsProps) return null;

      const value: unknown = get(yjsProps, fieldPath);

      // Check if the value is a RichText instance
      if (value != null && typeof value === 'object' && 'fragment' in value) {
        return value as RichText;
      }

      return null;
    },
  };

  return <YjsFormContext value={contextValue}>{children}</YjsFormContext>;
}
