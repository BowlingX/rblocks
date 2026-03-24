'use client'

import {
  componentSchemaToJsonSchema,
  defineComponent,
  field,
} from '@rblocks/core/schema'
import { PreviewCard } from '@/components/mdx/preview-card'

const schema = defineComponent({
  type: 'preview',
  props: field
    .object({
      min: field.number({ label: 'Min' }),
      max: field.number({ label: 'Max' }),
    })
    .refine((data) => data.max > data.min, {
      error: 'Max must be greater than min',
      path: ['max'],
    }),
})

const form = componentSchemaToJsonSchema(schema)

export function CrossFieldExample() {
  return <PreviewCard {...form} />
}
