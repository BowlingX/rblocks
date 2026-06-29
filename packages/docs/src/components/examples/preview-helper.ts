import type { z } from 'zod'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
} from '@rblocks/core/schema'

export function buildPreviewProps(props: z.ZodObject<z.ZodRawShape>) {
  return componentSchemaToFormSchemaProps(
    defineComponent({ type: 'preview', props }),
  )
}
