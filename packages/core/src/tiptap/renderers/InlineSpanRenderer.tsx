import type { ReactNode } from 'react'

import { shouldRenderTrailingBreak } from './trailing-break.js'

/**
 * Creates an InlineSpanRenderer with an optional CSS class applied.
 * Base prose normalization styles are always included.
 */
export function createInlineSpanRenderer(className?: string) {
  return function InlineSpanRendererWithClass({
    children,
  }: {
    children?: ReactNode
  }) {
    return (
      <span className={className}>
        {children}
        {shouldRenderTrailingBreak(children) && (
          <br className="ProseMirror-trailingBreak" />
        )}
      </span>
    )
  }
}
