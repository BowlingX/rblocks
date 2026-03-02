import { componentSchemaToJsonSchema } from '@rblocks/core/schema'
import { defineComponent } from '@rblocks/core/schema/cms'
import type { z } from 'zod'

export function createPreview(props: z.ZodObject<z.ZodRawShape>) {
  return componentSchemaToJsonSchema(
    defineComponent({ type: 'preview', props }),
  )
}
