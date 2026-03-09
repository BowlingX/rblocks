import {
  componentSchemaToJsonSchema,
  defineComponent,
} from '@rblocks/core/schema'
import type { z } from 'zod'

export function createPreview(props: z.ZodObject<z.ZodRawShape>) {
  const { jsonSchema, uiSchema } = componentSchemaToJsonSchema(
    defineComponent({ type: 'preview', props }),
  )
  // The "~standard" key is coming from zod and not serializable
  const { '~standard': _, ...restJson } = jsonSchema
  return { uiSchema, jsonSchema: restJson }
}
