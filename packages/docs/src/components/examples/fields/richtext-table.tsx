'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { rates } from './richtext-table-snippet'

function cell(
  type: 'tableHeader' | 'tableCell',
  text: string,
  attrs: Record<string, unknown> = {},
) {
  return {
    type,
    attrs,
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  }
}

const row = (...content: ReturnType<typeof cell>[]) => ({
  type: 'tableRow',
  content,
})

const RATES = {
  type: 'doc',
  content: [
    {
      type: 'table',
      content: [
        row(
          cell('tableHeader', 'Room'),
          cell('tableHeader', 'April to June'),
          cell('tableHeader', 'July to September'),
        ),
        row(
          cell('tableCell', 'Garden room'),
          cell('tableCell', '€120', { background: 'rgb(52 199 89 / 0.18)' }),
          cell('tableCell', '€180'),
        ),
        row(
          cell('tableCell', 'Harbour loft'),
          cell('tableCell', '€190'),
          cell('tableCell', '€260'),
        ),
        row(
          cell('tableCell', 'Breakfast is part of every rate.', { colspan: 3 }),
        ),
      ],
    },
  ],
}

export function RichtextTableExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: rates.default(RATES) })),
    [],
  )
  return <PreviewCard {...form} />
}
