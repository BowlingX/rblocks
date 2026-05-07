import type { CSSProperties } from 'react'

interface AttrsWithTextAlign {
  textAlign?: string | null
  style?: CSSProperties
  [key: string]: unknown
}

/**
 * The `@tiptap/extension-text-align` extension stores the active alignment
 * as a `textAlign` global attribute on `paragraph` / `heading` nodes. In
 * the live editor TipTap's `renderHTML` translates that to an inline
 * `style="text-align: …"`, but the static renderer's
 * `mapAttrsToHTMLAttributes` doesn't run extension hooks, so the bare
 * `textAlign` attribute would otherwise be spread onto the DOM and React
 * would log "unknown prop on a DOM element".
 *
 * This helper extracts the attribute and converts it into a React `style`
 * prop, returning the rest unchanged.
 */
export function extractTextAlignStyle(attributes: AttrsWithTextAlign) {
  const { textAlign, style, ...rest } = attributes
  if (!textAlign) return rest
  return {
    ...rest,
    style: { ...style, textAlign: textAlign as CSSProperties['textAlign'] },
  }
}
