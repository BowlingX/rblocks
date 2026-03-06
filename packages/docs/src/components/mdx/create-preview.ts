import { componentSchemaToJsonSchema } from '@rblocks/core/schema'
import { defineComponent } from '@rblocks/core/schema/cms'
import type { z } from 'zod'

export function createPreview(props: z.ZodObject<z.ZodRawShape>) {
  // The JSON Schema conversion from zod seems to contain non-primitive types that are not serializable
  // We just make sure we pass only what is supported for RSC
  return JSON.parse(
    JSON.stringify(
      componentSchemaToJsonSchema(defineComponent({ type: 'preview', props })),
    ),
  )
}
