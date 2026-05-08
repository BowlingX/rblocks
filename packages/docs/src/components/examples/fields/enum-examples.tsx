'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'
import { TextAlignCenter, TextAlignEnd, TextAlignStart } from 'lucide-react'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

export function SizeEnumExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          value: field.enum({
            label: 'Size',
            options: ['small', 'medium', 'large'],
          }),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}

export function OptionalSizeEnumExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          optionalValue: field
            .enum({
              label: 'Size',
              placeholder: 'Pick a size',
              options: ['small', 'medium', 'large'],
            })
            .optional(),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}

export function CountryComboboxExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          countries: field
            .enum({
              label: 'Country',
              widget: 'combobox',
              placeholder: 'Pick a country',
              options: [
                { value: 'us', label: 'United States' },
                { value: 'ca', label: 'Canada' },
                { value: 'de', label: 'Germany' },
              ],
            })
            .default('us')
            .nullable(),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}

export function SizeRadioExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          size: field
            .enum({
              label: 'Size',
              description: 'A description',
              widget: 'radio',
              options: [
                { value: 'tiny', label: 'Tiny' },
                { value: 'small', label: 'Small' },
                { value: 'large', label: 'Large' },
              ],
            })
            .default('small'),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}

export function PositionRadioWithIconsExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          position: field
            .enum({
              label: 'Position',
              widget: 'radio',
              options: [
                {
                  value: 'start',
                  label: <TextAlignStart key="start" aria-label="small" />,
                },
                {
                  value: 'center',
                  label: <TextAlignCenter key="center" aria-label="center" />,
                },
                {
                  value: 'end',
                  label: <TextAlignEnd key="end" aria-label="end" />,
                },
              ],
            })
            .default('start'),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}

export function TagsMultiselectExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          tags: field
            .array(
              field.enum({
                widget: 'combobox',
                options: [
                  { value: 'tag1', label: 'Tag 1' },
                  { value: 'tag2', label: 'Tag 2' },
                  { value: 'tag3', label: 'Tag 3' },
                ],
              }),
              {
                uniqueItems: true,
                placeholder: 'Pick some tags',
                description: 'A description',
                label: 'Tags',
              },
            )
            .default(['tag1']),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
