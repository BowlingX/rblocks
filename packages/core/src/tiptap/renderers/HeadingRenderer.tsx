import type { ReactNode } from 'react'

import type { Node } from '@tiptap/pm/model'

import { mapAttrsToHTMLAttributes } from '@tiptap/static-renderer/pm/react'

import { HEADING_LEVELS } from '#tiptap/schema'

import { extractTextAlignStyle } from './text-align.js'
import { shouldRenderTrailingBreak } from './trailing-break.js'

type HeadingLevel = (typeof HEADING_LEVELS)[number]

/**
 * Creates a HeadingRenderer with an optional CSS class applied.
 * Base prose normalization styles are always included.
 */
export function createHeadingRenderer(className?: string) {
  return function HeadingRendererWithClass({
    children,
    node,
  }: {
    children?: ReactNode
    node: Node
  }) {
    const { key, level, ...rest } = mapAttrsToHTMLAttributes(node.attrs)
    const attributes = extractTextAlignStyle(rest)
    const Tag =
      `h${HEADING_LEVELS.includes(level) ? level : 1}` as `h${HeadingLevel}`

    return (
      <Tag key={key} {...attributes} className={className}>
        {children}
        {shouldRenderTrailingBreak(children) && (
          <br className="ProseMirror-trailingBreak" />
        )}
      </Tag>
    )
  }
}
