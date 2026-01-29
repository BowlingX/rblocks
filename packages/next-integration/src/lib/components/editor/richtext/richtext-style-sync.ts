import { useEffect, useRef, useState } from 'react';
import type { RegisteredIframe } from '../store';

/** Element types we extract base styles for */
/** We might want to extend this list in the future, what about tables etc. ? */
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
  'img',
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
  'verticalAlign',
  'color',
  'alignItems',
  'quotes',
  'margin',
  'objectFit',
  'padding',
  'listStyleType',
  'listStylePosition',
  'textDecoration',
  'background',
  'borderLeft',
  'wordWrap',
  'whiteSpace',
] as const;

/** Pseudo elements to check for styles */
const PSEUDO_ELEMENTS = ['::before', '::after', '::marker'] as const;

/** Additional CSS properties for pseudo elements (includes content) */
const PSEUDO_STYLE_PROPERTIES = [
  'content',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'lineHeight',
  'letterSpacing',
  'color',
  'margin',
  'padding',
  'display',
  'position',
  'top',
  'left',
  'right',
  'bottom',
  'width',
  'height',
  'background',
  'border',
  'borderRadius',
] as const;

/**
 * Regex for finding uppercase letters in camelCase strings.
 * Safe to reuse with .replace() as it resets lastIndex upon completion.
 */
const CAMEL_TO_KEBAB_REGEX = /([A-Z])/g;

/** Convert camelCase to kebab-case */
function toKebabCase(str: string): string {
  return str.replace(CAMEL_TO_KEBAB_REGEX, '-$1').toLowerCase();
}

const CSS_PROPERTIES = STYLE_PROPERTIES.map((prop) => toKebabCase(prop));
const PSEUDO_CSS_PROPERTIES = PSEUDO_STYLE_PROPERTIES.map((prop) =>
  toKebabCase(prop),
);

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
  let result = '';

  for (const cssProp of CSS_PROPERTIES) {
    const value = computed.getPropertyValue(cssProp);

    if (value && value !== 'none' && value !== 'normal' && value !== '0px') {
      result += `${cssProp}: ${value}; `;
    }
  }
  result = result.trim();
  cache.set(element, result);
  return result;
}

/**
 * Extract computed styles for a pseudo element (::before, ::after, ::marker).
 * Returns null if the pseudo element has no content (doesn't exist visually).
 */
function getPseudoElementStyleString(
  element: Element,
  pseudo: string,
  win: Window,
): string | null {
  const computed = win.getComputedStyle(element, pseudo);
  const content = computed.getPropertyValue('content');

  // Pseudo element doesn't exist if content is 'none' or empty
  if (!content || content === 'none' || content === '""' || content === "''") {
    return null;
  }

  let result = '';

  for (const cssProp of PSEUDO_CSS_PROPERTIES) {
    const value = computed.getPropertyValue(cssProp);

    if (value && value !== 'none' && value !== 'normal' && value !== '0px') {
      result += `${cssProp}: ${value}; `;
    }
  }

  return result.trim() || null;
}

/**
 * Extract one style rule per tag from PROSE_ELEMENTS.
 * Uses the first matching element of each tag as the "base" style.
 * Also extracts pseudo element styles (::before, ::after, ::marker).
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

    // Extract pseudo element styles
    for (const pseudo of PSEUDO_ELEMENTS) {
      const pseudoStyle = getPseudoElementStyleString(element, pseudo, win);
      if (pseudoStyle) {
        baseStyles.set(`${tag}${pseudo}`, pseudoStyle);
      }
    }
  }

  return baseStyles;
}

/**
 * Walk the element tree and collect per-element styles that differ from base.
 * Only generates nth-of-type selectors for elements whose computed styles
 * don't match the base style for their tag. Uses nth-of-type instead of
 * nth-child so that ProseMirror widget decorations don't shift indices.
 * Also collects pseudo element styles that differ from base.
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
  const tagCounts = new Map<string, number>();

  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    const tag = child.tagName.toLowerCase();
    const count = (tagCounts.get(tag) ?? 0) + 1;
    tagCounts.set(tag, count);
    const path = `${pathPrefix} > ${tag}:nth-of-type(${count})`;
    const styleString = getElementStyleString(child, win, cache);

    // Only add if this element's styles differ from its tag's base
    if (styleString && styleString !== baseStyles.get(tag)) {
      result.set(path, styleString);
    }

    // Check pseudo elements for this specific element
    for (const pseudo of PSEUDO_ELEMENTS) {
      const pseudoStyle = getPseudoElementStyleString(child, pseudo, win);
      const basePseudoKey = `${tag}${pseudo}`;
      // Add if pseudo exists and differs from base (or base doesn't have it)
      if (pseudoStyle && pseudoStyle !== baseStyles.get(basePseudoKey)) {
        result.set(`${path}${pseudo}`, pseudoStyle);
      }
    }

    if (child.children.length > 0) {
      collectOverrides(child, win, path, baseStyles, result, cache);
    }
  }
}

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
  // Keys may include pseudo elements like "li::marker"
  for (const [selector, styleString] of baseStyles) {
    rules.push(`#${escapedId} .ProseMirror ${selector} { ${styleString} }`);
  }

  // Per-element overrides (nth-of-type selectors)
  for (const [selector, styleString] of overrides) {
    rules.push(`${selector} { ${styleString} }`);
  }

  return rules.join('\n');
}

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
 * 2. Per-element overrides — nth-of-type selectors only for elements that differ
 *    from their tag's base style (e.g. :last-child with different color)
 *
 * Caches both layers and uses a MutationObserver to incrementally update
 * only the overrides when DOM changes. ResizeObserver triggers a full
 * re-extraction when the iframe resizes (media queries may change).
 *
 * This should work well with large documents, but there may be some performance
 * overhead during initial load and rapid DOM changes.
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
  const syncTimeoutRef = useRef<ReturnType<
    typeof requestAnimationFrame
  > | null>(null);
  const resizeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

    const getPassCache = (): WeakMap<Element, string> => {
      if (!computedCacheRef.current) {
        computedCacheRef.current = new WeakMap<Element, string>();
      }
      return computedCacheRef.current;
    };

    // Full extraction — base tags + all overrides
    const fullSync = () => {
      const start = performance.now();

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

      const duration = performance.now() - start;
      console.log(`[StyleSync] fullSync: ${duration.toFixed(2)}ms`);
    };

    // Incremental update — re-extract and compare against cache
    const incrementalSync = () => {
      if (!cacheRef.current) {
        fullSync();
        return;
      }

      const start = performance.now();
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

      const duration = performance.now() - start;
      console.log(
        `[StyleSync] incrementalSync: ${duration.toFixed(2)}ms (changed: ${baseChanged || overridesChanged})`,
      );
    };

    const scheduleIncrementalSync = () => {
      if (syncTimeoutRef.current) {
        cancelAnimationFrame(syncTimeoutRef.current);
      }
      syncTimeoutRef.current = requestAnimationFrame(() => {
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
          // Only invalidate the specific element that changed.
          // Added nodes aren't in cache. Removed nodes are handled by GC.
          if (record.target instanceof Element) {
            cache.delete(record.target);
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
    // Debounced to avoid thrashing during drag resize
    const resizeObserver = new ResizeObserver(() => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      resizeTimeoutRef.current = setTimeout(() => {
        fullSync();
      }, 150);
    });

    resizeObserver.observe(iframeEl);

    return () => {
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
      if (resizeTimeoutRef.current) clearTimeout(resizeTimeoutRef.current);
      cacheRef.current = null;
      computedCacheRef.current = null;
    };
  }, [isEditing, iframeId, nodeId, fieldPath, editorId, iframes]);

  return cssRules;
}

function mapsEqual(a: Map<string, string>, b: Map<string, string>): boolean {
  if (a === b) return true;
  if (a.size !== b.size) return false;

  for (const key of a.keys()) {
    if (a.get(key) !== b.get(key)) {
      return false;
    }
  }
  return true;
}
