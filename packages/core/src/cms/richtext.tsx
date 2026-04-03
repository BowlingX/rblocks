import { getSchema } from '@tiptap/core'
import type { Extensions } from '@tiptap/core'
import { renderToReactElement } from '@tiptap/static-renderer/pm/react'
import type { ReactNode } from 'react'
import type { z } from 'zod'
import {
  getFieldMeta,
  getSchemaAtPath,
  type RichTextNodeClasses,
  type SingleBlockConfig,
  unwrapZodSchema,
} from '#schema'
import { buildExtensions } from '#tiptap/extensions'
import {
  createHeadingRenderer,
  createInlineSpanRenderer,
  createParagraphRenderer,
} from '#tiptap/renderers'

const baseExtensions = buildExtensions()
const pmSchema = getSchema(baseExtensions)

export { pmSchema }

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
      <span data-richtext-field={fieldPath} style={{ display: 'contents' }}>
        {content}
      </span>
    )
  }

  return content
}

export function isProseMirrorJson(
  value: unknown,
): value is Record<string, unknown> {
  if (value == null || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  return (
    typeof obj['type'] === 'string' &&
    obj['type'] === 'doc' &&
    (obj['content'] === undefined || Array.isArray(obj['content']))
  )
}

export function getRichTextMetaFromSchema(schema: z.ZodType | undefined): {
  nodeClasses?: RichTextNodeClasses
  singleBlock?: SingleBlockConfig
} {
  if (!schema) return {}
  const meta = getFieldMeta(schema)
  if (meta?.widget === 'richtext') {
    return {
      nodeClasses: meta.nodeClasses,
      singleBlock: meta.singleBlock,
    }
  }
  return {}
}

export function getFieldSchemaAtPath(
  schema: z.ZodType,
  path: string[],
): z.ZodType | undefined {
  return getSchemaAtPath(schema, path) ?? undefined
}

export function getArrayElementSchema(
  schema: z.ZodType | undefined,
): z.ZodType | undefined {
  if (!schema) return undefined
  const unwrapped = unwrapZodSchema(schema)
  if ('element' in unwrapped && unwrapped.element) {
    return unwrapped.element as z.ZodType
  }
  return undefined
}

export const renderStaticRichText: RichTextRenderFn = (
  value,
  _fieldPath,
  fieldSchema,
) => {
  if (!isProseMirrorJson(value)) return undefined
  const { nodeClasses, singleBlock } = getRichTextMetaFromSchema(fieldSchema)
  return renderRichTextJsonToReact(value, undefined, nodeClasses, singleBlock)
}

export type RichTextRenderFn = (
  value: unknown,
  fieldPath: string,
  fieldSchema: z.ZodType | undefined,
) => ReactNode | undefined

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
      processed[key] = value.map((item, index) =>
        item && typeof item === 'object'
          ? processPropsForRender(
              item as Record<string, unknown>,
              elementSchema,
              `${fieldPath}.${index}`,
              renderRichText,
            )
          : item,
      )
    } else {
      processed[key] = value
    }
  }

  return processed
}
