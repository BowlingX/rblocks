import { getSchema } from '@tiptap/core'
import { renderToReactElement } from '@tiptap/static-renderer/pm/react'
import type { ReactNode } from 'react'
import type { z } from 'zod'
import { createHeadingRenderer } from '@/lib/components/editor/tiptap/components/HeadingRenderer'
import { createInlineSpanRenderer } from '@/lib/components/editor/tiptap/components/InlineSpanRenderer'
import { createParagraphRenderer } from '@/lib/components/editor/tiptap/components/ParagraphRenderer'
import { buildExtensions } from '@/lib/components/editor/tiptap/extensions'
import {
  getFieldMeta,
  type RichTextNodeClasses,
  type SingleBlockConfig,
} from '@/lib/schema/cms'

const baseExtensions = buildExtensions()
const pmSchema = getSchema(baseExtensions)

export { pmSchema }

export function renderRichTextJsonToReact(
  json: Record<string, unknown>,
  fieldPath?: string,
  nodeClasses?: RichTextNodeClasses | null,
  singleBlock?: SingleBlockConfig | null,
): ReactNode {
  const extensions = buildExtensions({ nodeClasses, singleBlock })

  const paragraphRenderer = createParagraphRenderer(nodeClasses?.paragraph)
  const headingRenderer = createHeadingRenderer(nodeClasses?.heading)
  const inlineSpanRenderer = createInlineSpanRenderer(nodeClasses?.inlineSpan)

  const content = renderToReactElement({
    content: json,
    extensions,
    options: {
      nodeMapping: {
        paragraph: paragraphRenderer,
        heading: headingRenderer,
        inlineSpan: inlineSpanRenderer,
      },
    },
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
    typeof obj.type === 'string' &&
    obj.type === 'doc' &&
    (obj.content === undefined || Array.isArray(obj.content))
  )
}

export function getRichTextMetaFromSchema(schema: z.ZodTypeAny | undefined): {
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
  schema: z.ZodTypeAny,
  path: string[],
): z.ZodTypeAny | undefined {
  let current = schema

  for (const part of path) {
    if ('shape' in current && current.shape) {
      const shape = current.shape as Record<string, z.ZodTypeAny>
      if (part in shape) {
        current = shape[part]
      } else {
        return undefined
      }
    } else {
      return undefined
    }
  }

  return current
}

export function getArrayElementSchema(
  schema: z.ZodTypeAny | undefined,
): z.ZodTypeAny | undefined {
  if (!schema) return undefined
  if ('element' in schema && schema.element) {
    return schema.element as z.ZodTypeAny
  }
  return undefined
}

export type RichTextRenderFn = (
  value: unknown,
  fieldPath: string,
  fieldSchema: z.ZodTypeAny | undefined,
) => ReactNode | undefined

export function processPropsForRender(
  props: Record<string, unknown>,
  propsSchema: z.ZodTypeAny | undefined,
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
