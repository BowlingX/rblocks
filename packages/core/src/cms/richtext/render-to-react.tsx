import type { ReactNode } from 'react'

import type { Schema } from '@tiptap/pm/model'

import { Node as PMNode } from '@tiptap/pm/model'
import { renderToReactElement } from '@tiptap/static-renderer/pm/react'
import { cx } from 'cva'

import type {
  RichTextFieldMeta,
  RichTextNodeClasses,
  SingleBlockConfig,
} from '#schema'

import { resolveEnabledFeatures } from '#tiptap/schema'
import tableStyles from '#tiptap/table/tables.module.css'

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

const TEXT_LINKS: RichTextMarkMapping = { link: renderChildren }

const richTextClass = cx(styles['richtext'], tableStyles['tables'])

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
      <span data-richtext-field={fieldPath} className={richTextClass}>
        {content}
      </span>
    )
  }

  return <span className={richTextClass}>{content}</span>
}

interface FieldRenderMeta {
  nodeClasses?: RichTextNodeClasses | null
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
}

interface FieldRenderOverrides {
  nodes?: RichTextNodeMapping
  marks?: RichTextMarkMapping
}

/** Renders a field's stored JSON; without the `link` feature its stored links render as their text, whatever `marks` maps. */
export function renderFieldRichText(
  json: Record<string, unknown>,
  { nodeClasses, singleBlock, features }: FieldRenderMeta,
  { nodes, marks }: FieldRenderOverrides = {},
) {
  return renderRichTextJsonToReact(
    json,
    undefined,
    nodeClasses,
    singleBlock,
    nodes,
    resolveEnabledFeatures(features).link ? marks : { ...marks, ...TEXT_LINKS },
  )
}
