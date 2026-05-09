'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'
import { z } from 'zod'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

export function LinkUnionExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          link: field.union(
            [
              field.object({
                page: field.string({
                  label: 'Page ID',
                  placeholder: 'about-us',
                }),
              }),
              field.object({
                url: field.url({ label: 'URL' }),
                openInNewTab: field.boolean({ label: 'Open in new tab' }),
              }),
            ],
            {
              label: 'Link',
              optionLabels: ['Internal page', 'External URL'],
            },
          ),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}

export function PriceOverrideExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          price: field.discriminatedUnion(
            'custom',
            [
              field.object({
                custom: z.literal(false),
              }),
              field.object({
                custom: z.literal(true),
                amount: field.number({ label: 'Amount' }).min(0),
                currency: field.string({ label: 'Currency' }),
              }),
            ],
            {
              label: 'Price',
              discriminatorLabel: 'Override catalog price',
            },
          ),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
