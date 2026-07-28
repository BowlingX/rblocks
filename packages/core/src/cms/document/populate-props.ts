import type * as Y from 'yjs'
import type { z } from 'zod'

import { getFieldMeta } from '#schema/meta'
import { type ConversionContext, processPendingFragments, toYjs } from '#yjs'

export function populatePropsFromSchema(
  propsMap: Y.Map<unknown>,
  intentionalProps: Record<string, unknown>,
  parsedProps: Record<string, unknown>,
  shape: Record<string, z.ZodType>,
): void {
  const processedKeys = new Set<string>()
  const ctx: ConversionContext = { pendingFragments: [] }

  for (const [key, fieldSchema] of Object.entries(shape)) {
    const meta = getFieldMeta(fieldSchema)
    processedKeys.add(key)

    if (meta?.yjs && key in intentionalProps) {
      propsMap.set(key, toYjs(intentionalProps[key], ctx))
    } else if (meta?.yjs) {
      propsMap.set(key, meta.yjs.init())
    } else if (key in parsedProps) {
      propsMap.set(key, toYjs(parsedProps[key], ctx))
    }
  }

  for (const [key, value] of Object.entries(intentionalProps)) {
    if (!processedKeys.has(key)) {
      propsMap.set(key, toYjs(value, ctx))
    }
  }

  processPendingFragments(ctx)
}
