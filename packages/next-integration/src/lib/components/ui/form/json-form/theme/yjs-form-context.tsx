'use client';

import type { JSONContent } from '@tiptap/core';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { get } from 'es-toolkit/compat';
import { createContext, type ReactNode, use, useMemo, useRef } from 'react';
import { prosemirrorJSONToYXmlFragment } from 'y-prosemirror';
import * as Y from 'yjs';
import {
  isRichText,
  RICH_TEXT_PLACEHOLDER,
  type RichText,
  type YMapProxy,
} from '@/lib/yjs/proxy';

// Create a default ProseMirror schema for conversion
const defaultPmSchema = getSchema([StarterKit]);

// =============================================================================
// Y.js Form Context
// =============================================================================

/**
 * Result type for getRichText - either a collaborative fragment or pending content.
 */
export type RichTextResult =
  | { type: 'fragment'; richText: RichText }
  | { type: 'pending'; content: JSONContent | null };

/**
 * Context value for providing Y.js access to form widgets.
 * This allows richtext widgets to access the Y.XmlFragment directly
 * for real-time collaboration support.
 */
export interface YjsFormContextValue {
  /**
   * Get richtext data by field path.
   * Returns either:
   * - { type: 'fragment', richText } - if XmlFragment exists, use collaborative mode
   * - { type: 'pending', content } - if no fragment yet, use regular ProseMirror state
   */
  getRichText: (fieldPath: string) => RichTextResult | null;

  /**
   * Update pending content for a path (used when no fragment exists yet).
   */
  setPendingContent: (fieldPath: string, content: JSONContent) => void;

  /**
   * Get pending content for a path.
   */
  getPendingContent: (fieldPath: string) => JSONContent | null;

  /**
   * Commit pending content to the Y.js proxy as an XmlFragment.
   * Call this when form data is being written to ensure richtext fields
   * are properly converted to XmlFragments.
   *
   * @param fieldPath - The path to commit (e.g., "items.0.title")
   * @param proxy - The proxy to write to
   * @returns true if content was committed, false if no pending content
   */
  commitPendingToFragment: (
    fieldPath: string,
    proxy: YMapProxy<Record<string, unknown>>,
  ) => boolean;

  /**
   * Check if a path has pending content that needs to be committed.
   */
  hasPendingContent: (fieldPath: string) => boolean;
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
  /**
   * The Y.Doc for creating new XmlFragments.
   * Required for lazy initialization of richtext fields in new array items.
   */
  ydoc: Y.Doc | null;
}

/**
 * Navigate to a path and set a value on a proxy.
 * Creates missing structure along the way (objects for map access, extends arrays).
 */
function setAtPath(
  proxy: YMapProxy<Record<string, unknown>>,
  fieldPath: string,
  value: unknown,
): boolean {
  const parts = fieldPath.split('.');
  const lastPart = parts.pop();
  if (!lastPart) return false;

  // Navigate to the parent object, creating missing structure along the way
  let current: unknown = proxy;
  for (const part of parts) {
    if (current == null || typeof current !== 'object') return false;

    const isNumeric = /^\d+$/.test(part);
    if (isNumeric && Array.isArray(current)) {
      const index = parseInt(part, 10);
      // Ensure the array has an item at this index
      if (current[index] == null) {
        current[index] = {};
      }
      current = current[index];
    } else {
      const currentObj = current as Record<string, unknown>;
      if (currentObj[part] == null) {
        currentObj[part] = {};
      }
      current = currentObj[part];
    }
  }

  if (current == null || typeof current !== 'object') return false;

  // Set the value
  (current as Record<string, unknown>)[lastPart] = value;
  return true;
}

/**
 * Provider for Y.js form context.
 * Wraps the JSONForm to provide richtext widgets with access to Y.XmlFragments.
 */
export function YjsFormProvider<T extends Record<string, unknown>>({
  children,
  yjsProps,
  ydoc: _ydoc,
}: YjsFormProviderProps<T>) {
  // Store pending content for paths that don't have Y.js fragments yet
  // This is used for newly added array items before they're committed
  const pendingContentRef = useRef<Map<string, JSONContent>>(new Map());

  const contextValue: YjsFormContextValue = useMemo(
    () => ({
      getRichText: (fieldPath: string): RichTextResult | null => {
        if (!yjsProps) return null;

        const value: unknown = get(yjsProps, fieldPath);

        // Check if the value is already a RichText instance (has XmlFragment)
        if (isRichText(value)) {
          return { type: 'fragment', richText: value as RichText };
        }

        // If no XmlFragment exists, return pending mode
        // This happens for new array items or when placeholder is present
        const needsPending =
          value == null || value === '' || value === RICH_TEXT_PLACEHOLDER;
        if (needsPending) {
          const existingContent = pendingContentRef.current.get(fieldPath);
          return { type: 'pending', content: existingContent ?? null };
        }

        return null;
      },

      setPendingContent: (fieldPath: string, content: JSONContent) => {
        pendingContentRef.current.set(fieldPath, content);
      },

      getPendingContent: (fieldPath: string) => {
        return pendingContentRef.current.get(fieldPath) ?? null;
      },

      commitPendingToFragment: (
        fieldPath: string,
        proxy: YMapProxy<Record<string, unknown>>,
      ): boolean => {
        const content = pendingContentRef.current.get(fieldPath);
        if (!content) return false;

        // Create a new XmlFragment and populate it with the content
        const fragment = new Y.XmlFragment();
        prosemirrorJSONToYXmlFragment(defaultPmSchema, content, fragment);

        // Set the fragment at the path
        const success = setAtPath(proxy, fieldPath, fragment);
        if (success) {
          // Clear the pending content
          pendingContentRef.current.delete(fieldPath);
        }

        return success;
      },

      hasPendingContent: (fieldPath: string): boolean => {
        return pendingContentRef.current.has(fieldPath);
      },
    }),
    [yjsProps],
  );

  return <YjsFormContext value={contextValue}>{children}</YjsFormContext>;
}
