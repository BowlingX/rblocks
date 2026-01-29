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
 * Extracts computed styles and generates CSS rules:
 * 1. Base tag styles (p, h1, etc.) — from the first match of each tag
 * 2. Per-element overrides — nth-of-type selectors for elements that differ
 *
 * MutationObserver triggers re-sync on DOM changes. ResizeObserver triggers
 * re-sync on iframe width changes (media queries may affect styles).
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
      return;
    }

    const selectorPrefix = `#${CSS.escape(editorId)} .ProseMirror`;

    // Track iframe width to avoid unnecessary syncs (null = skip first observation)
    let lastIframeWidth: number | null = null;

    // Syncs computed styles from source element to CSS rules.
    // Uses a fresh WeakMap per pass to dedupe getComputedStyle calls within
    // a single tree walk (elements are re-created on each render anyway).
    const syncStyles = () => {
      const computedCache = new WeakMap<Element, string>();

      const rootStyle = getElementStyleString(
        richtextElement,
        iframeWin,
        computedCache,
      );
      const baseStyles = extractBaseTagStyles(
        richtextElement,
        iframeWin,
        computedCache,
      );
      const overrides = new Map<string, string>();
      collectOverrides(
        richtextElement,
        iframeWin,
        selectorPrefix,
        baseStyles,
        overrides,
        computedCache,
      );

      // Only update state if styles actually changed
      const prev = cacheRef.current;
      if (
        !prev ||
        prev.rootStyle !== rootStyle ||
        !mapsEqual(prev.baseStyles, baseStyles) ||
        !mapsEqual(prev.overrides, overrides)
      ) {
        cacheRef.current = { rootStyle, baseStyles, overrides };
        setCssRules(buildCSS(rootStyle, baseStyles, overrides, editorId));
      }
    };

    const scheduleSync = () => {
      if (syncTimeoutRef.current) {
        cancelAnimationFrame(syncTimeoutRef.current);
      }
      syncTimeoutRef.current = requestAnimationFrame(syncStyles);
    };

    // Initial extraction
    syncStyles();

    // Watch for DOM changes in the iframe's richtext element
    const mutationObserver = new MutationObserver(scheduleSync);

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
      resizeTimeoutRef.current = setTimeout(syncStyles, 150);
    });

    resizeObserver.observe(iframeEl);

    return () => {
      cancelAnimationFrame(observerSetupId);
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      if (syncTimeoutRef.current) cancelAnimationFrame(syncTimeoutRef.current);
      if (resizeTimeoutRef.current) clearTimeout(resizeTimeoutRef.current);
      cacheRef.current = null;
    };
  }, [isEditing, iframeId, nodeId, fieldPath, editorId, iframes]);

  return cssRules;
}
