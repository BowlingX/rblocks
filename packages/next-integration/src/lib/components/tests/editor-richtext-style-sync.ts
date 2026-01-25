import { useEffect, useRef, useState } from 'react';
import type { RegisteredIframe } from './editor-store';

// =============================================================================
// STYLE EXTRACTION
// =============================================================================

/** Element types we extract base styles for */
const PROSE_ELEMENTS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'a',
  'strong',
  'em',
] as const;

/** CSS properties to extract for each element */
const STYLE_PROPERTIES = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'color',
  'margin',
  'padding',
  'listStyleType',
  'listStylePosition',
  'textDecoration',
  'background',
  'borderLeft',
  'wordWrap',
  'whiteSpace',
] as const;

/** Convert camelCase to kebab-case */
function toKebabCase(str: string): string {
  return str.replace(/([A-Z])/g, '-$1').toLowerCase();
}

/**
 * Extract computed styles for an element as a formatted CSS declaration string.
 * Uses a WeakMap cache to avoid redundant getComputedStyle calls.
 */
function getElementStyleString(
  element: Element,
  win: Window,
  cache: WeakMap<Element, string>,
): string {
  const cached = cache.get(element);
  if (cached !== undefined) {
    return cached;
  }

  const computed = win.getComputedStyle(element);
  const parts: string[] = [];

  for (const prop of STYLE_PROPERTIES) {
    const value = computed[prop];
    if (value && value !== 'none' && value !== 'normal' && value !== '0px') {
      parts.push(`${toKebabCase(prop)}: ${value};`);
    }
  }

  const result = parts.join(' ');
  cache.set(element, result);
  return result;
}

// =============================================================================
// BASE TAG STYLES
// =============================================================================

/**
 * Extract one style rule per tag from PROSE_ELEMENTS.
 * Uses the first matching element of each tag as the "base" style.
 */
function extractBaseTagStyles(
  richtextElement: Element,
  win: Window,
  cache: WeakMap<Element, string>,
): Map<string, string> {
  const baseStyles = new Map<string, string>();

  for (const tag of PROSE_ELEMENTS) {
    const element = richtextElement.querySelector(tag);
    if (!element) continue;

    const styleString = getElementStyleString(element, win, cache);
    if (styleString) {
      baseStyles.set(tag, styleString);
    }
  }

  return baseStyles;
}

// =============================================================================
// PER-ELEMENT OVERRIDES
// =============================================================================

/**
 * Walk the element tree and collect per-element styles that differ from base.
 * Only generates nth-child selectors for elements whose computed styles
 * don't match the base style for their tag.
 */
function collectOverrides(
  parent: Element,
  win: Window,
  pathPrefix: string,
  baseStyles: Map<string, string>,
  result: Map<string, string>,
  cache: WeakMap<Element, string>,
): void {
  const children = parent.children;

  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    const path = `${pathPrefix} > :nth-child(${i + 1})`;
    const tag = child.tagName.toLowerCase();
    const styleString = getElementStyleString(child, win, cache);

    // Only add if this element's styles differ from its tag's base
    if (styleString && styleString !== baseStyles.get(tag)) {
      result.set(path, styleString);
    }

    if (child.children.length > 0) {
      collectOverrides(child, win, path, baseStyles, result, cache);
    }
  }
}

// =============================================================================
// CSS GENERATION
// =============================================================================

/**
 * Build the full CSS string from base tag styles + per-element overrides.
 */
function buildCSS(
  rootStyleString: string | null,
  baseStyles: Map<string, string>,
  overrides: Map<string, string>,
  editorId: string,
): string {
  const escapedId = CSS.escape(editorId);
  const rules: string[] = [];

  // Root element styles
  if (rootStyleString) {
    rules.push(`#${escapedId} { ${rootStyleString} }`);
  }

  // Base tag rules (e.g. #editor .ProseMirror p { ... })
  for (const [tag, styleString] of baseStyles) {
    rules.push(`#${escapedId} .ProseMirror ${tag} { ${styleString} }`);
  }

  // Per-element overrides (nth-child selectors)
  for (const [selector, styleString] of overrides) {
    rules.push(`${selector} { ${styleString} }`);
  }

  return rules.join('\n');
}

// =============================================================================
// HOOK
// =============================================================================

interface StyleCache {
  rootStyle: string | null;
  baseStyles: Map<string, string>;
  overrides: Map<string, string>;
}

/**
 * Hook to sync styles from source richtext element to editor overlay.
 *
 * Uses a two-layer approach:
 * 1. Base tag styles (p, h1, etc.) — extracted once per tag from the first match
 * 2. Per-element overrides — nth-child selectors only for elements that differ
 *    from their tag's base style (e.g. :last-child with different color)
 *
 * Caches both layers and uses a MutationObserver to incrementally update
 * only the overrides when DOM changes. ResizeObserver triggers a full
 * re-extraction when the iframe resizes (media queries may change).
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
  const rafScheduledRef = useRef(false);

  useEffect(() => {
    if (!isEditing || !iframeId || !nodeId || !fieldPath) {
      setCssRules('');
      cacheRef.current = null;
      computedCacheRef.current = null;
      return;
    }

    const iframe = iframes.get(iframeId);
    const iframeEl = iframe?.iframeRef.current;
    const iframeWin = iframeEl?.contentWindow;
    const iframeDoc = iframeWin?.document;

    if (!iframeEl || !iframeWin || !iframeDoc) {
      setCssRules('');
      cacheRef.current = null;
      computedCacheRef.current = null;
      return;
    }

    const richtextElement = iframeDoc.querySelector(
      `[data-node-id="${nodeId}"] [data-richtext-field="${fieldPath}"]`,
    );

    if (!richtextElement) {
      setCssRules('');
      cacheRef.current = null;
      computedCacheRef.current = null;
      return;
    }

    const selectorPrefix = `#${CSS.escape(editorId)} .ProseMirror`;

    const invalidateCacheForSubtree = (
      root: Element,
      cache: WeakMap<Element, string>,
    ) => {
      cache.delete(root);
      const walker = iframeDoc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
      let node = walker.nextNode();
      while (node) {
        cache.delete(node as Element);
        node = walker.nextNode();
      }
    };

    const getPassCache = (): WeakMap<Element, string> => {
      if (!computedCacheRef.current) {
        computedCacheRef.current = new WeakMap<Element, string>();
      }
      return computedCacheRef.current;
    };

    // Full extraction — base tags + all overrides
    const fullSync = () => {
      computedCacheRef.current = new WeakMap<Element, string>();
      const passCache = getPassCache();

      const rootStyle = getElementStyleString(
        richtextElement,
        iframeWin,
        passCache,
      );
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

      cacheRef.current = {
        rootStyle: rootStyle || null,
        baseStyles,
        overrides,
      };
      setCssRules(buildCSS(rootStyle || null, baseStyles, overrides, editorId));
    };

    // Incremental update — re-extract and compare against cache
    const incrementalSync = () => {
      if (!cacheRef.current) {
        fullSync();
        return;
      }

      const passCache = getPassCache();

      // Re-extract base styles (they may change if elements are added/removed)
      const baseStyles = extractBaseTagStyles(
        richtextElement,
        iframeWin,
        passCache,
      );

      // Collect current overrides (only elements differing from base)
      const overrides = new Map<string, string>();
      collectOverrides(
        richtextElement,
        iframeWin,
        selectorPrefix,
        baseStyles,
        overrides,
        passCache,
      );

      // Check if anything changed — comparing both base and overrides
      const cache = cacheRef.current;
      const baseChanged = !mapsEqual(cache.baseStyles, baseStyles);
      const overridesChanged = !mapsEqual(cache.overrides, overrides);

      if (baseChanged || overridesChanged) {
        cache.baseStyles = baseStyles;
        cache.overrides = overrides;
        setCssRules(buildCSS(cache.rootStyle, baseStyles, overrides, editorId));
      }
    };

    const scheduleIncrementalSync = () => {
      if (rafScheduledRef.current) return;
      rafScheduledRef.current = true;
      requestAnimationFrame(() => {
        rafScheduledRef.current = false;
        incrementalSync();
      });
    };

    // Initial full extraction
    fullSync();

    // Watch for DOM changes in the iframe's richtext element
    const mutationObserver = new MutationObserver((records) => {
      const cache = computedCacheRef.current;
      if (cache) {
        for (const record of records) {
          if (record.target instanceof Element) {
            invalidateCacheForSubtree(record.target, cache);
          }
          for (const node of record.addedNodes) {
            if (node instanceof Element) {
              invalidateCacheForSubtree(node, cache);
            }
          }
        }
      }
      scheduleIncrementalSync();
    });

    mutationObserver.observe(richtextElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style'],
    });

    // Re-extract fully on iframe resize (media queries may change)
    const resizeObserver = new ResizeObserver(() => {
      fullSync();
    });

    resizeObserver.observe(iframeEl);

    return () => {
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      cacheRef.current = null;
      computedCacheRef.current = null;
      rafScheduledRef.current = false;
    };
  }, [isEditing, iframeId, nodeId, fieldPath, editorId, iframes]);

  return cssRules;
}

// =============================================================================
// UTILS
// =============================================================================

/** Shallow equality check for two Maps */
function mapsEqual(a: Map<string, string>, b: Map<string, string>): boolean {
  if (a.size !== b.size) return false;
  for (const [key, value] of a) {
    if (b.get(key) !== value) return false;
  }
  return true;
}
