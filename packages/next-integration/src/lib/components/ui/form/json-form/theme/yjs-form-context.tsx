'use client';

import { cloneDeep, get, set } from 'es-toolkit/compat';
import { createContext, type ReactNode, use, useMemo } from 'react';
import {
  isRichText,
  isRichTextPlaceholder,
  type RichText,
  type YMapProxy,
} from '@/lib/yjs/proxy';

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
  getRichText: (fieldPath: string) => RichText | null;

  /**
   * Hydrate form data by replacing RICH_TEXT_PLACEHOLDER values with actual
   * fragment content from the proxy. Returns a cloned object with full content.
   * @param formData - The form data containing placeholders
   * @param basePath - Optional base path prefix for proxy lookups
   */
  hydrateFormData: <T>(formData: T, basePath?: string) => T;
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

        const value = get(proxy, fieldPath);
        if (isRichText(value)) {
          return value;
        }
        return null;
      },

      hydrateFormData: <T,>(formData: T, basePath?: string): T => {
        if (!proxy || formData == null) return formData;

        // Clone to avoid mutating original
        const result = cloneDeep(formData);

        // Recursively find and replace placeholders
        const hydrate = (value: unknown, path: string): void => {
          if (isRichTextPlaceholder(value)) {
            // Found placeholder - get actual content from proxy
            const proxyPath = basePath ? `${basePath}.${path}` : path;
            const richText = get(proxy, proxyPath);
            if (isRichText(richText)) {
              set(result as object, path, richText.toJSONContent());
            }
          } else if (Array.isArray(value)) {
            for (let i = 0; i < value.length; i++) {
              hydrate(value[i], path ? `${path}.${i}` : String(i));
            }
          } else if (value !== null && typeof value === 'object') {
            for (const [key, val] of Object.entries(value)) {
              hydrate(val, path ? `${path}.${key}` : key);
            }
          }
        };

        hydrate(result, '');
        return result;
      },
    }),
    [proxy],
  );

  return <YjsFormContext value={contextValue}>{children}</YjsFormContext>;
}
