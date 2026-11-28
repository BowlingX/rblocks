import * as z from 'zod'

import { field, type EnumOption } from '#schema'

import type { messages } from './site-preview-controls.lang.js'

export type PreviewSelection =
  | { mode: 'automatic' }
  | { mode: 'date'; at?: string }
  | { mode: 'variant'; variant?: string }

/** A selection that names its date or variant. */
export type CompletePreviewSelection =
  | { mode: 'automatic' }
  | { mode: 'date'; at: string }
  | { mode: 'variant'; variant: string }

export type PreviewLabel = (key: keyof typeof messages) => string

export function previewSelectionField({
  label,
  options,
  variantId,
  automatic = true,
  timezone,
}: {
  label: PreviewLabel
  options: readonly EnumOption[]
  variantId?: string
  automatic?: boolean
  timezone?: string
}) {
  const date = field.object({
    mode: z.literal('date'),
    at: field
      .datetime({
        label: label('date'),
        description: timezone,
        clearable: true,
      })
      .optional(),
  })
  const variant = field.object({
    mode: z.literal('variant'),
    ...(options.length > 0
      ? {
          variant: field
            .enum({ label: label('variant'), options })
            .default(variantId ?? options[0]!.value),
        }
      : {}),
  })
  const current = field.object({ mode: z.literal('automatic') })
  const meta = {
    widget: 'plain' as const,
    discriminatorLabel: label('mode'),
    optionLabels: {
      automatic: label('automatic'),
      date: label('dateMode'),
      variant: label('specificVariant'),
    },
  }
  if (!automatic) return field.discriminatedUnion('mode', [variant, date], meta)
  return options.length > 0
    ? field.discriminatedUnion('mode', [current, date, variant], meta)
    : field.discriminatedUnion('mode', [current, date], meta)
}
