import type { ReactNode } from 'react'

import type { Node } from '@tiptap/pm/model'

import { mapAttrsToHTMLAttributes } from '@tiptap/static-renderer/pm/react'
import { clsx } from 'clsx'

import styles from './prose.module.css'
import { extractTextAlignStyle } from './text-align.js'
import { shouldRenderTrailingBreak } from './trailing-break.js'

/**
 * Creates a HeadingRenderer with an optional CSS class applied.
 * Base prose normalization styles are always included.
 */
export function createHeadingRenderer(className?: string) {
  const merged = clsx(styles['prose'], className)
  return function HeadingRendererWithClass({
    children,
    node,
  }: {
    children?: ReactNode
    node: Node
  }) {
    const { key, level, ...rest } = mapAttrsToHTMLAttributes(node.attrs)
    const attributes = extractTextAlignStyle(rest)
    const Tag = `h${level || 1}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

    return (
      <Tag key={key} {...attributes} className={merged}>
        {children}
        {shouldRenderTrailingBreak(children) && (
          <br className="ProseMirror-trailingBreak" />
        )}
      </Tag>
    )
  }
}
