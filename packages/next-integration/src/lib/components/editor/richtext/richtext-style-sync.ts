import { useEffect, useRef, useState } from 'react';
import type { RegisteredIframe } from '../store';
import {
  buildCSS,
  collectOverrides,
  extractBaseTagStyles,
  getElementStyleString,
  mapsEqual,
} from './richtext-style-utils';

// =============================================================================
// Types
// =============================================================================

interface StyleCache {
  rootStyle: string | null;
  baseStyles: Map<string, string>;
  overrides: Map<string, string>;
}

// =============================================================================
// Hook
// =============================================================================

/**
 * Hook to sync styles from source richtext element to editor overlay.
 *
 * Uses a two-layer approach:
 * 1. Base tag styles (p, h1, etc.) — extracted once per tag from the first match
 * 2. Per-element overrides — nth-of-type selectors only for elements that differ
 *    from their tag's base style (e.g. :last-child with different color)
 *
 * Caches both layers and uses a MutationObserver to incrementally update
 * only the overrides when DOM changes. ResizeObserver triggers a full
 * re-extraction when the iframe width changes (media queries may change).
 */
export function useRichtextStyleSync(
  iframeId: string | null,
  nodeId: string | null,
  fieldPath: string | null,
  isEditing: boolean,
  editorId: string,
  iframes: Map<string, RegisteredIframe>,
): string {
  const [cssRules, setCssRules] = useState('');
  const cacheRef = useRef<StyleCache | null>(null);
  const computedCacheRef = useRef<WeakMap<Element, string> | null>(null);
  const syncTimeoutRef = useRef<number | null>(null);
  const resizeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const iframe = isEditing && iframeId ? iframes.get(iframeId) : null;
    const iframeEl = iframe?.iframeRef.current;
    const iframeWin = iframeEl?.contentWindow;
    const iframeDoc = iframeWin?.document;

    // query for our richtext element
    const richtextElement = iframeDoc?.querySelector(
      `[data-node-id="${nodeId}"] [data-richtext-field="${fieldPath}"]`,
    );

    if (!isEditing || !richtextElement || !iframeWin || !iframeEl) {
      setCssRules('');
      cacheRef.current = null;
      computedCacheRef.current = null;
      return;
    }

    const selectorPrefix = `#${CSS.escape(editorId)} .ProseMirror`;

    // Track iframe width to avoid unnecessary syncs (null = skip first observation)
    let lastIframeWidth: number | null = null;

    const syncStyles = (clearCache: boolean) => {
      // Initialize or clear cache as needed
      if (clearCache || !computedCacheRef.current) {
        computedCacheRef.current = new WeakMap<Element, string>();
      }
      const passCache = computedCacheRef.current;

      // Extract root style only on first sync or full refresh
      const rootStyle =
        clearCache || !cacheRef.current
          ? getElementStyleString(richtextElement, iframeWin, passCache)
          : cacheRef.current.rootStyle;

      const baseStyles = extractBaseTagStyles(
        richtextElement,
        iframeWin,
        passCache,
      );

      const overrides = new Map<string, string>();
      collectOverrides(
        richtextElement,
        iframeWin,
        selectorPrefix,
        baseStyles,
        overrides,
        passCache,
      );

      // Check if anything changed
      const cache = cacheRef.current;
      const hasChanges =
        !cache ||
        clearCache ||
        !mapsEqual(cache.baseStyles, baseStyles) ||
        !mapsEqual(cache.overrides, overrides);

      if (hasChanges) {
        cacheRef.current = {
          rootStyle: rootStyle || null,
          baseStyles,
          overrides,
        };
        setCssRules(
          buildCSS(rootStyle || null, baseStyles, overrides, editorId),
        );
      }
    };

    const scheduleIncrementalSync = () => {
      if (syncTimeoutRef.current) {
        cancelAnimationFrame(syncTimeoutRef.current);
      }
      syncTimeoutRef.current = requestAnimationFrame(() => {
        syncStyles(false);
      });
    };

    // Initial full extraction
    syncStyles(true);

    // Watch for DOM changes in the iframe's richtext element
    const mutationObserver = new MutationObserver((records) => {
      const cache = computedCacheRef.current;
      if (cache) {
        // Aggregate targets in a Set to dedupe before invalidating
        const targets = new Set<Element>();
        for (const record of records) {
          if (record.target instanceof Element) {
            targets.add(record.target);
          }
        }
        for (const target of targets) {
          cache.delete(target);
        }
      }
      scheduleIncrementalSync();
    });

    // Delay observer registration to avoid catching initial DOM changes
    const observerSetupId = requestAnimationFrame(() => {
      mutationObserver.observe(richtextElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style'],
      });
    });

    // Re-extract fully on iframe width change (media queries may change)
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;

      const { width } = entry.contentRect;

      // Skip initial observation - just record the width
      if (lastIframeWidth === null) {
        lastIframeWidth = width;
        return;
      }

      // Only sync on width changes (height changes are content reflow)
      if (width === lastIframeWidth) return;
      lastIframeWidth = width;

      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      resizeTimeoutRef.current = setTimeout(() => {
        syncStyles(true);
      }, 150);
    });

    resizeObserver.observe(iframeEl);

    return () => {
      cancelAnimationFrame(observerSetupId);
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      if (syncTimeoutRef.current) cancelAnimationFrame(syncTimeoutRef.current);
      if (resizeTimeoutRef.current) clearTimeout(resizeTimeoutRef.current);
      cacheRef.current = null;
      computedCacheRef.current = null;
    };
  }, [isEditing, iframeId, nodeId, fieldPath, editorId, iframes]);

  return cssRules;
}
