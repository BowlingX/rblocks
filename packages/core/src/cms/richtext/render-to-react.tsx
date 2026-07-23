import type { ReactNode } from 'react'

import { renderToReactElement } from '@tiptap/static-renderer/pm/react'

import type { RichTextNodeClasses, SingleBlockConfig } from '#schema'

import {
  type RichTextMarkMapping,
  type RichTextNodeMapping,
  getRenderConfig,
} from './render-config.js'
import styles from './render-to-react.module.css'

export function renderRichTextJsonToReact(
  json: Record<string, unknown>,
  fieldPath?: string,
  nodeClasses?: RichTextNodeClasses | null,
  singleBlock?: SingleBlockConfig | null,
  nodeMappingOverrides?: RichTextNodeMapping,
  markMappingOverrides?: RichTextMarkMapping,
): ReactNode {
  const { extensions, nodeMapping, markMapping } = getRenderConfig(
    nodeClasses,
    singleBlock,
  )

  const content = renderToReactElement({
    content: json,
    extensions,
    options: {
      nodeMapping: nodeMappingOverrides
        ? { ...nodeMapping, ...nodeMappingOverrides }
        : nodeMapping,
      markMapping: markMappingOverrides
        ? { ...markMapping, ...markMappingOverrides }
        : markMapping,
    },
  })

  if (fieldPath) {
    return (
      <span data-richtext-field={fieldPath} className={styles['richtext']}>
        {content}
      </span>
    )
  }

  return <span className={styles['richtext']}>{content}</span>
}
