import {
  componentSchemaToJsonSchema,
  defineComponent,
} from '@rblocks/core/schema'
import type { z } from 'zod'

export function createPreview(props: z.ZodObject<z.ZodRawShape>) {
  // The JSON Schema conversion from zod seems to contain non-primitive types that are not serializable
  // We just make sure we pass only what is supported for RSC
  const { validate, ...rest } = componentSchemaToJsonSchema(
    defineComponent({ type: 'preview', props }),
  )
  return JSON.parse(JSON.stringify(rest))
}
