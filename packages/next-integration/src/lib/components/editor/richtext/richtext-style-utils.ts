import type { Node } from '@tiptap/pm/model';

// =============================================================================
// Constants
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
  'img',
] as const;

/** Pseudo elements to check for styles */
const PSEUDO_ELEMENTS = ['::before', '::after', '::marker'] as const;

/** Values to ignore when extracting styles (common defaults) */
const IGNORED_STYLE_VALUES = new Set(['', 'none', 'normal', '0px']);

/** Values indicating a pseudo element has no content (doesn't exist visually) */
const EMPTY_CONTENT_VALUES = new Set(['', 'none', '""', "''"]);

/** CSS properties to extract for each element (camelCase) */
const STYLE_PROPERTIES_CAMEL = [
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

/** Additional CSS properties for pseudo elements (camelCase) */
const PSEUDO_PROPERTIES_CAMEL = [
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

// Pre-compute kebab-case versions for CSS output
const CAMEL_TO_KEBAB_REGEX = /([A-Z])/g;
const toKebabCase = (str: string) =>
  str.replace(CAMEL_TO_KEBAB_REGEX, '-$1').toLowerCase();

const STYLE_PROPERTIES_KEBAB = STYLE_PROPERTIES_CAMEL.map(toKebabCase);
const PSEUDO_PROPERTIES_KEBAB = PSEUDO_PROPERTIES_CAMEL.map(toKebabCase);

// =============================================================================
// Style Extraction Helpers
// =============================================================================

/**
 * Builds a CSS declaration string from computed styles.
 * Uses array accumulation for better performance than string concatenation.
 */
function buildStyleString(
  computed: CSSStyleDeclaration,
  properties: readonly string[],
): string {
  const declarations: string[] = [];

  for (const prop of properties) {
    const value = computed.getPropertyValue(prop);
    if (!IGNORED_STYLE_VALUES.has(value)) {
      declarations.push(`${prop}: ${value}`);
    }
  }

  return declarations.join('; ');
}

/**
 * Extract computed styles for an element as a formatted CSS declaration string.
 * Uses a WeakMap cache to avoid redundant getComputedStyle calls.
 */
export function getElementStyleString(
  element: Element,
  win: Window,
  cache: WeakMap<Element, string>,
): string {
  const cached = cache.get(element);
  if (cached !== undefined) return cached;

  const computed = win.getComputedStyle(element);
  const result = buildStyleString(computed, STYLE_PROPERTIES_KEBAB);
  cache.set(element, result);
  return result;
}

/**
 * Extract computed styles for a pseudo element (::before, ::after, ::marker).
 * Returns null if the pseudo element has no content (doesn't exist visually).
 */
function getPseudoStyleString(
  element: Element,
  pseudo: string,
  win: Window,
): string | null {
  const computed = win.getComputedStyle(element, pseudo);
  const content = computed.getPropertyValue('content');

  // Pseudo element doesn't exist if content is empty
  if (EMPTY_CONTENT_VALUES.has(content)) return null;

  const result = buildStyleString(computed, PSEUDO_PROPERTIES_KEBAB);
  return result || null;
}

// =============================================================================
// Style Collection
// =============================================================================

/**
 * Extract one style rule per tag from PROSE_ELEMENTS.
 * Uses the first matching element of each tag as the "base" style.
 * Also extracts pseudo element styles (::before, ::after, ::marker).
 */
export function extractBaseTagStyles(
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
      const pseudoStyle = getPseudoStyleString(element, pseudo, win);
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
 */
export function collectOverrides(
  parent: Element,
  win: Window,
  pathPrefix: string,
  baseStyles: Map<string, string>,
  result: Map<string, string>,
  cache: WeakMap<Element, string>,
): void {
  // Short-circuit if no base styles exist (nothing to compare against)
  if (baseStyles.size === 0) return;

  const children = parent.children;
  const tagCounts = new Map<string, number>();

  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    const tag = child.tagName.toLowerCase();
    const count = (tagCounts.get(tag) ?? 0) + 1;
    tagCounts.set(tag, count);

    const path = `${pathPrefix} > ${tag}:nth-of-type(${count})`;
    const styleString = getElementStyleString(child, win, cache);
    const baseStyle = baseStyles.get(tag);

    // Only add if this element's styles differ from its tag's base
    if (styleString && styleString !== baseStyle) {
      result.set(path, styleString);
    }

    // Check pseudo elements for differences from base (or add if no base exists)
    for (const pseudo of PSEUDO_ELEMENTS) {
      const pseudoStyle = getPseudoStyleString(child, pseudo, win);
      if (!pseudoStyle) continue;

      const basePseudoKey = `${tag}${pseudo}`;
      const basePseudoStyle = baseStyles.get(basePseudoKey);

      // Add override if style differs from base, or if no base exists for this pseudo
      if (pseudoStyle !== basePseudoStyle) {
        result.set(`${path}${pseudo}`, pseudoStyle);
      }
    }

    if (child.children.length > 0) {
      collectOverrides(child, win, path, baseStyles, result, cache);
    }
  }
}

// =============================================================================
// CSS Building
// =============================================================================

/**
 * Build the full CSS string from base tag styles + per-element overrides.
 */
export function buildCSS(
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
  for (const [selector, styleString] of baseStyles) {
    rules.push(`#${escapedId} .ProseMirror ${selector} { ${styleString} }`);
  }

  // Per-element overrides (nth-of-type selectors)
  for (const [selector, styleString] of overrides) {
    rules.push(`${selector} { ${styleString} }`);
  }

  return rules.join('\n');
}

// =============================================================================
// Utilities
// =============================================================================

export function mapsEqual(
  a: Map<string, string>,
  b: Map<string, string>,
): boolean {
  if (a === b) return true;
  if (a.size !== b.size) return false;

  for (const key of a.keys()) {
    if (a.get(key) !== b.get(key)) return false;
  }
  return true;
}

/**
 * Creates an (opinionated) structure fingerprint from a ProseMirror document.
 *
 *
 * Captures block structure (with heading levels), inline nodes, and marks.
 * Returns a string like "paragraph:bold+img,heading2:italic" that
 * represents the document's structure. Used to detect when structure changes.
 */
export function getDocStructureFingerprint(doc: Node): string {
  const parts: string[] = [];
  const state = { blockName: '', blockContent: new Set<string>() };

  const flushBlock = () => {
    if (!state.blockName) return;
    const contentSuffix =
      state.blockContent.size > 0
        ? `:${[...state.blockContent].sort().join('+')}`
        : '';
    parts.push(state.blockName + contentSuffix);
  };

  doc.descendants((node) => {
    if (node.isBlock) {
      flushBlock();
      // Include heading level in block name (heading1, heading2, etc.)
      const level = node.attrs?.level;
      state.blockName =
        node.type.name === 'heading' && level
          ? `${node.type.name}${level}`
          : node.type.name;
      state.blockContent = new Set();
    }

    // Track inline nodes (image, hardBreak, etc.) - exclude text nodes
    if (node.isInline && !node.isText) {
      state.blockContent.add(node.type.name);
    }

    // Collect marks within current block
    for (const mark of node.marks) {
      state.blockContent.add(mark.type.name);
    }

    return true;
  });

  // Flush last block
  flushBlock();

  return parts.join(',');
}
