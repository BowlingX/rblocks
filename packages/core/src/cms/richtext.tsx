import type { ReactNode } from 'react'

import type { Extensions } from '@tiptap/core'
import type { z } from 'zod'

import { getSchema } from '@tiptap/core'
import { renderToReactElement } from '@tiptap/static-renderer/pm/react'

import {
  type RichTextNodeClasses,
  type SingleBlockConfig,
  getArrayElementSchema,
  getFieldMeta,
  getFieldSchemaAtPath,
} from '#schema'
import { buildExtensions } from '#tiptap/extensions'
import { isProseMirrorJson } from '#tiptap/json.js'
import {
  createHeadingRenderer,
  createInlineSpanRenderer,
  createParagraphRenderer,
} from '#tiptap/renderers'
import { ITEM_ID_KEY } from '#yjs/proxy/types.js'

const baseExtensions = buildExtensions()
const pmSchema = getSchema(baseExtensions)

export { pmSchema }

// oxlint-disable-next-line typescript/no-explicit-any
type NodeRenderer = (ctx: any) => ReactNode

interface RenderConfig {
  extensions: Extensions
  nodeMapping: Record<string, NodeRenderer>
}

// TODO: Revisit the cache here (leaks)
const renderConfigCache = new Map<string, RenderConfig>()

function getRenderConfig(
  nodeClasses?: RichTextNodeClasses | null,
  singleBlock?: SingleBlockConfig | null,
): RenderConfig {
  const key = JSON.stringify([nodeClasses ?? null, singleBlock ?? null])

  let config = renderConfigCache.get(key)
  if (config) {
    return config
  }

  config = {
    extensions: buildExtensions({ nodeClasses, singleBlock }),
    nodeMapping: {
      paragraph: createParagraphRenderer(nodeClasses?.paragraph),
      heading: createHeadingRenderer(nodeClasses?.heading),
      inlineSpan: createInlineSpanRenderer(nodeClasses?.inlineSpan),
    },
  }
  renderConfigCache.set(key, config)
  return config
}

const richtextWrapperStyle = { display: 'contents' }

export function renderRichTextJsonToReact(
  json: Record<string, unknown>,
  fieldPath?: string,
  nodeClasses?: RichTextNodeClasses | null,
  singleBlock?: SingleBlockConfig | null,
): ReactNode {
  const { extensions, nodeMapping } = getRenderConfig(nodeClasses, singleBlock)

  const content = renderToReactElement({
    content: json,
    extensions,
    options: { nodeMapping },
  })

  if (fieldPath) {
    return (
      <span data-richtext-field={fieldPath} style={richtextWrapperStyle}>
        {content}
      </span>
    )
  }

  return <span style={richtextWrapperStyle}>{content}</span>
}

export function getRichTextMetaFromSchema(schema: z.ZodType | undefined): {
  nodeClasses?: RichTextNodeClasses
  singleBlock?: SingleBlockConfig
  features?: import('#schema').RichTextFieldMeta['features']
} {
  if (!schema) return {}
  const meta = getFieldMeta(schema)
  if (meta?.widget === 'richtext') {
    return {
      nodeClasses: meta.nodeClasses,
      singleBlock: meta.singleBlock,
      features: meta.features,
    }
  }
  return {}
}

export const renderStaticRichText: RichTextRenderFn = (
  value,
  _fieldPath,
  fieldSchema,
) => {
  if (!isProseMirrorJson(value)) return
  const { nodeClasses, singleBlock } = getRichTextMetaFromSchema(fieldSchema)
  return renderRichTextJsonToReact(value, undefined, nodeClasses, singleBlock)
}

export type RichTextRenderFn = (
  value: unknown,
  fieldPath: string,
  fieldSchema: z.ZodType | undefined,
) => ReactNode | undefined

// FIXME: Currently a bottleneck, needs optimization / memoization
export function processPropsForRender(
  props: Record<string, unknown>,
  propsSchema: z.ZodType | undefined,
  parentPath: string,
  renderRichText: RichTextRenderFn,
): Record<string, unknown> {
  const processed: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(props)) {
    const fieldPath = parentPath ? `${parentPath}.${key}` : key

    const fieldSchema = propsSchema
      ? getFieldSchemaAtPath(propsSchema, [key])
      : undefined

    const richTextResult = renderRichText(value, fieldPath, fieldSchema)
    if (richTextResult !== undefined) {
      processed[key] = richTextResult
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      processed[key] = processPropsForRender(
        value as Record<string, unknown>,
        fieldSchema,
        fieldPath,
        renderRichText,
      )
    } else if (Array.isArray(value)) {
      const elementSchema = getArrayElementSchema(fieldSchema)
      processed[key] = value.map((item, index) => {
        if (!item || typeof item !== 'object') return item
        const processedItem = processPropsForRender(
          item as Record<string, unknown>,
          elementSchema,
          `${fieldPath}.${index}`,
          renderRichText,
        )
        // Preserve the synthetic `__id` from the proxy/serializer when it
        // exists (Yjs-backed runs); otherwise synthesise a stable per-path
        // id so static / preview rendering can still use `__id` as a key.
        if (typeof processedItem[ITEM_ID_KEY] !== 'string') {
          processedItem[ITEM_ID_KEY] = `${fieldPath}.${index}`
        }
        return processedItem
      })
    } else {
      processed[key] = value
    }
  }

  return processed
}
