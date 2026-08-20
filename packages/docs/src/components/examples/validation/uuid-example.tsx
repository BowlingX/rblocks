'use client'

import { useMemo } from 'react'

import { defineComponent, field } from '@rblocks/core/schema'
import { componentSchemaToFormSchemaProps } from '@rblocks/core/ui/form/json-form/json-schema'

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

export function UuidExample() {
  // Build the validator inside the client component so the function
  // methods on `validator` never cross the server→client RSC boundary.
  const form = useMemo(() => componentSchemaToFormSchemaProps(schema), [])
  return <PreviewCard {...form} />
}
