import type { z } from 'zod'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
} from '@rblocks/core/schema'

/**
 * Build a `<PreviewCard>` props object (jsonSchema + uiSchema + validator)
 * from a Zod schema. Must run on the client so the validator's function
 * methods don't cross the server→client RSC boundary
 */
export function buildPreviewProps(props: z.ZodObject<z.ZodRawShape>) {
  return componentSchemaToFormSchemaProps(
    defineComponent({ type: 'preview', props }),
  )
}
