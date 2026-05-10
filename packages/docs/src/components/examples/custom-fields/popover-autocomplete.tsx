'use client'

import { useMemo } from 'react'

import { CustomControlProvider } from '@rblocks/core/ui/form/json-form'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { customControls, fruitSchema } from './fruit-picker-snippet'

export function PopoverAutocompleteExample() {
  const form = useMemo(() => buildPreviewProps(fruitSchema), [])
  return (
    <CustomControlProvider controls={customControls}>
      <PreviewCard {...form} />
    </CustomControlProvider>
  )
}
