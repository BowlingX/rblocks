import type * as z from 'zod'

import { defineComponent } from '@rblocks/core/schema'
import { componentSchemaToFormSchemaProps } from '@rblocks/core/ui/form/json-form/json-schema'

export function buildPreviewProps(props: z.ZodObject<z.ZodRawShape>) {
  return componentSchemaToFormSchemaProps(
    defineComponent({ type: 'preview', props }),
  )
}
