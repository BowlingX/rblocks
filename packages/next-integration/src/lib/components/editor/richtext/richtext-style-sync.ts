import type { Editor } from '@tiptap/react';
import { useEffect, useRef, useState } from 'react';
import type { RegisteredIframe } from '../store';
import {
  buildCSS,
  collectOverrides,
  extractBaseTagStyles,
  getDocStructureFingerprint,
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
  structureFingerprint: string;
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
 * Uses editor's document structure fingerprint to detect when recalculation
 * is needed. Only syncs when structure changes (nodes added/removed), skipping
 * text-only changes. MutationObserver triggers syncs when source DOM updates.
 * ResizeObserver triggers re-sync on iframe width changes.
 */
export function useRichtextStyleSync(
  iframeId: string | null,
  nodeId: string | null,
  fieldPath: string | null,
  isEditing: boolean,
  editorId: string,
  iframes: Map<string, RegisteredIframe>,
  editor: Editor | null,
): string {
  const [cssRules, setCssRules] = useState('');
  const cacheRef = useRef<StyleCache | null>(null);
  const resizeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const iframe = isEditing && iframeId ? iframes.get(iframeId) : null;
    const iframeEl = iframe?.iframeRef.current;
    const iframeWin = iframeEl?.contentWindow;
    const iframeDoc = iframeWin?.document;

    // Query for our richtext element
    const richtextElement = iframeDoc?.querySelector(
      `[data-node-id="${nodeId}"] [data-richtext-field="${fieldPath}"]`,
    );

    if (!isEditing || !richtextElement || !iframeWin || !iframeEl) {
      setCssRules('');
      cacheRef.current = null;
      return;
    }

    const selectorPrefix = `#${CSS.escape(editorId)} .ProseMirror`;

    // Track iframe width for resize detection
    let lastIframeWidth: number | null = null;

    /**
     * Syncs computed styles from source element to CSS rules.
     * @param forceFullSync - If true, recalculates everything regardless of structure
     */
    const syncStyles = (forceFullSync = false) => {
      // Get current structure fingerprint from editor (if available)
      const currentFingerprint = editor?.state?.doc
        ? getDocStructureFingerprint(editor.state.doc)
        : '';

      const prev = cacheRef.current;

      // Skip sync if structure hasn't changed (text-only edit)
      if (
        !forceFullSync &&
        prev &&
        currentFingerprint &&
        prev.structureFingerprint === currentFingerprint
      ) {
        return;
      }

      // Fresh cache for this pass (elements may be re-created)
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
      if (
        !prev ||
        prev.rootStyle !== rootStyle ||
        !mapsEqual(prev.baseStyles, baseStyles) ||
        !mapsEqual(prev.overrides, overrides)
      ) {
        cacheRef.current = {
          rootStyle,
          baseStyles,
          overrides,
          structureFingerprint: currentFingerprint,
        };
        setCssRules(buildCSS(rootStyle, baseStyles, overrides, editorId));
      } else if (prev.structureFingerprint !== currentFingerprint) {
        // Structure changed but styles are the same - just update fingerprint
        cacheRef.current = {
          ...prev,
          structureFingerprint: currentFingerprint,
        };
      }
    };

    // Initial extraction (forced)
    syncStyles(true);

    // Watch for DOM changes in the iframe's richtext element
    // The structure fingerprint check inside syncStyles() will skip text-only changes
    const mutationObserver = new MutationObserver(() => syncStyles(false));

    // Delay observer registration to avoid catching initial DOM changes
    const observerSetupId = requestAnimationFrame(() => {
      mutationObserver.observe(richtextElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style'],
      });
    });

    // Re-extract on iframe width change (media queries may change)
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
      resizeTimeoutRef.current = setTimeout(() => syncStyles(true), 150);
    });

    resizeObserver.observe(iframeEl);

    return () => {
      cancelAnimationFrame(observerSetupId);
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      if (resizeTimeoutRef.current) clearTimeout(resizeTimeoutRef.current);
      cacheRef.current = null;
    };
  }, [isEditing, iframeId, nodeId, fieldPath, editorId, iframes, editor]);

  return cssRules;
}
