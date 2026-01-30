import type { Transaction } from '@tiptap/pm/state';
import {
  AddMarkStep,
  RemoveMarkStep,
  ReplaceAroundStep,
  ReplaceStep,
} from '@tiptap/pm/transform';
import type { Editor } from '@tiptap/react';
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
// Transaction Analysis
// =============================================================================

/**
 * Checks if a transaction contains structural changes that require style resync.
 * Returns true for node/mark changes, false for text-only changes.
 */
function hasStructuralChanges(tr: Transaction): boolean {
  if (!tr.docChanged) return false;

  for (const step of tr.steps) {
    // Mark changes always require resync
    if (
      step instanceof AddMarkStep ||
      step instanceof RemoveMarkStep ||
      step instanceof ReplaceAroundStep
    ) {
      return true;
    }

    // For ReplaceStep, check if it's text-only
    if (step instanceof ReplaceStep) {
      const slice = step.slice;

      // Empty slice with range > 1 char is likely block deletion
      if (slice.content.childCount === 0) {
        const range = step.to - step.from;
        if (range > 1) return true;
        continue;
      }

      // Check if content contains any non-text nodes
      let hasNonTextNode = false;
      slice.content.forEach((node) => {
        if (!node.isText) {
          hasNonTextNode = true;
        }
      });
      if (hasNonTextNode) return true;
    }
  }

  return false;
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
 * Uses editor transactions to detect structural changes. Only syncs when
 * structure changes (nodes/marks added/removed), skipping text-only changes.
 * MutationObserver triggers syncs when source DOM updates.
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
  // Flag set by transaction listener, consumed by MutationObserver
  const needsResyncRef = useRef(true);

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
     */
    const syncStyles = () => {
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

    // Initial extraction
    needsResyncRef.current = true;
    syncStyles();
    needsResyncRef.current = false;

    // Listen to editor transactions to detect structural changes
    const handleTransaction = ({
      transaction,
    }: {
      transaction: Transaction;
    }) => {
      const isStructural = hasStructuralChanges(transaction);
      if (isStructural) {
        needsResyncRef.current = true;
      }
    };
    editor?.on('transaction', handleTransaction);

    // Watch for DOM changes - only sync if structural changes were detected
    const mutationObserver = new MutationObserver(() => {
      if (needsResyncRef.current) {
        syncStyles();
        needsResyncRef.current = false;
      }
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
      resizeTimeoutRef.current = setTimeout(syncStyles, 150);
    });

    resizeObserver.observe(iframeEl);

    return () => {
      editor?.off('transaction', handleTransaction);
      cancelAnimationFrame(observerSetupId);
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      if (resizeTimeoutRef.current) clearTimeout(resizeTimeoutRef.current);
      cacheRef.current = null;
    };
  }, [isEditing, iframeId, nodeId, fieldPath, editorId, iframes, editor]);

  return cssRules;
}
