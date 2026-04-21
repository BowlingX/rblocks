'use client'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '@rblocks/core/schema'

import { PreviewCard } from '@/components/mdx/preview-card'

const schema = defineComponent({
  type: 'preview',
  props: field.object({
    id: field.uuid({
      label: 'ID',
      placeholder: '550e8400-e29b-41d4-a716-446655440000',
    }),
  }),
})

const form = componentSchemaToFormSchemaProps(schema)

export function UuidExample() {
  return <PreviewCard {...form} />
}
