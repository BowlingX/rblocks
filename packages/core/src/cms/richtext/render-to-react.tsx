import type { ReactNode } from 'react'

import type { Schema } from '@tiptap/pm/model'

import { Node as PMNode } from '@tiptap/pm/model'
import { renderToReactElement } from '@tiptap/static-renderer/pm/react'

import type { RichTextNodeClasses, SingleBlockConfig } from '#schema'

import {
  type RichTextMarkMapping,
  type RichTextNodeMapping,
  getRenderConfig,
} from './render-config.js'
import styles from './render-to-react.module.css'

/**
 * Pre-resolving is what lets the renderer skip its own per-call schema rebuild.
 * An unknown type throws here, so the raw JSON goes back for it to handle.
 */
function toRenderContent(json: Record<string, unknown>, schema: Schema) {
  try {
    return PMNode.fromJSON(schema, json)
  } catch {
    return json
  }
}

const renderChildren = ({ children }: { children?: ReactNode }) =>
  children ?? null

/** Stored JSON the schema cannot load (a stray attribute, a misplaced mark) renders as nothing. */
function renderOrNothing(render: () => ReactNode) {
  try {
    return render()
  } catch {
    return null
  }
}

export function renderRichTextJsonToReact(
  json: Record<string, unknown>,
  fieldPath?: string,
  nodeClasses?: RichTextNodeClasses | null,
  singleBlock?: SingleBlockConfig | null,
  nodeMappingOverrides?: RichTextNodeMapping,
  markMappingOverrides?: RichTextMarkMapping,
): ReactNode {
  const { extensions, schema, nodeMapping, markMapping } = getRenderConfig(
    nodeClasses,
    singleBlock,
  )

  const content = renderOrNothing(() =>
    renderToReactElement({
      content: toRenderContent(json, schema),
      extensions,
      options: {
        nodeMapping: nodeMappingOverrides
          ? { ...nodeMapping, ...nodeMappingOverrides }
          : nodeMapping,
        markMapping: markMappingOverrides
          ? { ...markMapping, ...markMappingOverrides }
          : markMapping,
        unhandledNode: renderChildren,
        unhandledMark: renderChildren,
      },
    }),
  )

  if (fieldPath) {
    return (
      <span data-richtext-field={fieldPath} className={styles['richtext']}>
        {content}
      </span>
    )
  }

  return <span className={styles['richtext']}>{content}</span>
}
