import type { ReactNode } from 'react'

import type { Node } from '@tiptap/pm/model'

import { mapAttrsToHTMLAttributes } from '@tiptap/static-renderer/pm/react'
import { clsx } from 'clsx'

import styles from './prose.module.css'
import { extractTextAlignStyle } from './text-align.js'
import { shouldRenderTrailingBreak } from './trailing-break.js'

/**
 * Creates a ParagraphRenderer with an optional CSS class applied.
 * Base prose normalization styles are always included.
 */
export function createParagraphRenderer(className?: string) {
  const merged = clsx(styles['prose'], className)
  return function ParagraphRendererWithClass({
    children,
    node,
  }: {
    children?: ReactNode
    node: Node
  }) {
    const { key: _key, ...rest } = mapAttrsToHTMLAttributes(node.attrs)
    const attributes = extractTextAlignStyle(rest)
    return (
      <p {...attributes} className={merged}>
        {children}
        {shouldRenderTrailingBreak(children) && (
          <br className="ProseMirror-trailingBreak" />
        )}
      </p>
    )
  }
}
