import type { ReactNode } from 'react'

import type * as z from 'zod'

import { getArrayElementSchema, getFieldSchemaAtPath } from '#schema'
import { isRichTextField } from '#schema/field-meta.js'
import { schemaForValue } from '#schema/schema-at-path.js'
import { ITEM_ID_KEY } from '#yjs/proxy/types.js'

export type RichTextRenderFn = (
  value: unknown,
  fieldPath: string,
  fieldSchema: z.ZodType | undefined,
) => ReactNode | undefined

/** An object left at a rich-text field once rich text rendered, which renders as nothing. */
export function isUnrenderableRichText(
  value: unknown,
  schema: z.ZodType | undefined,
) {
  return (
    typeof value === 'object' &&
    value !== null &&
    schema !== undefined &&
    isRichTextField(schema)
  )
}

// FIXME: Currently a bottleneck, needs optimization / memoization
export function processPropsForRender(
  props: Record<string, unknown>,
  propsSchema: z.ZodType | undefined,
  parentPath: string,
  renderRichText: RichTextRenderFn,
) {
  const processed: Record<string, unknown> = {}
  const schema = propsSchema && schemaForValue(propsSchema, props)

  for (const [key, value] of Object.entries(props)) {
    const fieldPath = parentPath ? `${parentPath}.${key}` : key

    const fieldSchema = schema ? getFieldSchemaAtPath(schema, [key]) : undefined

    const richTextResult = renderRichText(value, fieldPath, fieldSchema)
    if (richTextResult !== undefined) {
      processed[key] = richTextResult
    } else if (isUnrenderableRichText(value, fieldSchema)) {
      processed[key] = null
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      processed[key] = processPropsForRender(
        value as Record<string, unknown>,
        fieldSchema,
        fieldPath,
        renderRichText,
      )
    } else if (Array.isArray(value)) {
      processed[key] = processArrayItems(
        value,
        fieldSchema,
        fieldPath,
        renderRichText,
      )
    } else {
      processed[key] = value
    }
  }

  return processed
}

function processArrayItems(
  value: unknown[],
  fieldSchema: z.ZodType | undefined,
  fieldPath: string,
  renderRichText: RichTextRenderFn,
) {
  const elementSchema = getArrayElementSchema(fieldSchema)
  if (elementSchema && isRichTextField(elementSchema)) {
    return value.map(
      (item, index) =>
        renderRichText(item, `${fieldPath}.${index}`, elementSchema) ?? null,
    )
  }
  return value.map((item, index) => {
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
}
