import type { z } from 'zod'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
} from '@rblocks/core/schema'

export function createPreview(props: z.ZodObject<z.ZodRawShape>) {
  const { jsonSchema, uiSchema } = componentSchemaToFormSchemaProps(
    defineComponent({ type: 'preview', props }),
  )
  // The "~standard" key is coming from zod and not serializable
  const { '~standard': _, ...restJson } = jsonSchema
  return { uiSchema, jsonSchema: restJson }
}
