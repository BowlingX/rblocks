import { useEffect, useState } from 'react';
import type { RegisteredIframe } from './editor-store';

// =============================================================================
// STYLE SYNC UTILITIES
// =============================================================================

/** Element types we extract styles for */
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

/** Extract computed styles for an element */
function getElementStyles(
  element: Element,
  win: Window,
): Record<string, string> {
  const computed = win.getComputedStyle(element);
  const styles: Record<string, string> = {};

  for (const prop of STYLE_PROPERTIES) {
    const value = computed[prop];
    if (value && value !== 'none' && value !== 'normal' && value !== '0px') {
      styles[toKebabCase(prop)] = value;
    }
  }

  return styles;
}

/** Generate CSS rules from the richtext element's children */
function generateStyleRules(
  richtextElement: Element,
  iframeWin: Window,
  editorId: string,
): string {
  const rules: string[] = [];

  // Generate root element styles (applied to the editor wrapper)
  const rootStyles = getElementStyles(richtextElement, iframeWin);
  if (Object.keys(rootStyles).length > 0) {
    const rootStyleString = Object.entries(rootStyles)
      .map(([prop, value]) => `${prop}: ${value};`)
      .join(' ');
    rules.push(`#${editorId} { ${rootStyleString} }`);
  }

  // Generate prose element styles
  for (const tag of PROSE_ELEMENTS) {
    // Find an element of this type within the richtext field
    const element = richtextElement.querySelector(tag);
    if (!element) continue;

    const styles = getElementStyles(element, iframeWin);
    if (Object.keys(styles).length === 0) continue;

    // Generate CSS rule targeting this element inside our editor
    const styleString = Object.entries(styles)
      .map(([prop, value]) => `${prop}: ${value};`)
      .join(' ');

    rules.push(`#${editorId} .ProseMirror ${tag} { ${styleString} }`);
  }

  return rules.join('\n');
}

/**
 * Hook to sync styles from source richtext element to editor.
 * Extracts computed styles for each prose element type (h1-h6, p, ul, etc.)
 * from the source richtext field and generates scoped CSS rules.
 * Re-syncs on iframe resize to capture media query changes.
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

  useEffect(() => {
    if (!isEditing || !iframeId || !nodeId || !fieldPath) {
      setCssRules('');
      return;
    }

    const iframe = iframes.get(iframeId);
    const iframeEl = iframe?.iframeRef.current;
    const iframeWin = iframeEl?.contentWindow;
    const iframeDoc = iframeWin?.document;

    if (!iframeEl || !iframeWin || !iframeDoc) {
      setCssRules('');
      return;
    }

    // Find the specific richtext element being edited
    const richtextElement = iframeDoc.querySelector(
      `[data-node-id="${nodeId}"] [data-richtext-field="${fieldPath}"]`,
    );

    if (!richtextElement) {
      setCssRules('');
      return;
    }

    // Extract and set styles
    const syncStyles = () => {
      const rules = generateStyleRules(richtextElement, iframeWin, editorId);
      setCssRules(rules);
    };

    // Initial sync
    syncStyles();

    // Re-sync on iframe resize (media queries may change)
    const resizeObserver = new ResizeObserver(() => {
      syncStyles();
    });

    resizeObserver.observe(iframeEl);

    return () => {
      resizeObserver.disconnect();
    };
  }, [isEditing, iframeId, nodeId, fieldPath, editorId, iframes]);

  return cssRules;
}
