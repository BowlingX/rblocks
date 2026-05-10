'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { countries } from './enum-country-combobox-snippet'

export function CountryComboboxExample() {
  const form = useMemo(() => buildPreviewProps(field.object({ countries })), [])
  return <PreviewCard {...form} />
}
