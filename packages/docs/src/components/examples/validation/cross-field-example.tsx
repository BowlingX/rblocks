'use client'

// fallow-ignore-file code-duplication
// docs example must stay self-contained

import { useMemo } from 'react'

import { defineComponent, field } from '@rblocks/core/schema'
import { componentSchemaToFormSchemaProps } from '@rblocks/core/ui/form/json-form/json-schema'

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

export function CrossFieldExample() {
  // Build the validator inside the client component so the function
  // methods on `validator` never cross the server→client RSC boundary.
  const form = useMemo(() => componentSchemaToFormSchemaProps(schema), [])
  return <PreviewCard {...form} />
}
