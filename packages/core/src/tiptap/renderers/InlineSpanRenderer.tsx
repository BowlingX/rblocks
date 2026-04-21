import type { ReactNode } from 'react'

import { clsx } from 'clsx'

import styles from './prose.module.css'
import { shouldRenderTrailingBreak } from './trailing-break.js'

/**
 * Creates an InlineSpanRenderer with an optional CSS class applied.
 * Base prose normalization styles are always included.
 */
export function createInlineSpanRenderer(className?: string) {
  const merged = clsx(styles['prose'], styles['inline'], className)
  return function InlineSpanRendererWithClass({
    children,
  }: {
    children?: ReactNode
  }) {
    return (
      <span className={merged}>
        {children}
        {shouldRenderTrailingBreak(children) && (
          <br className="ProseMirror-trailingBreak" />
        )}
      </span>
    )
  }
}
