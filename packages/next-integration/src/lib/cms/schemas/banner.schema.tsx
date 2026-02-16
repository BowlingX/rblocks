import { Flag } from 'lucide-react'
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms'

export const bannerSchema = defineComponent({
  type: 'banner',
  treeIcon: <Flag />,
  props: field.object({
    text: field.richtext({
      label: 'Text',
      singleBlock: { tag: 'paragraph' },
    }),
    backgroundColor: field.color(
      [
        { value: 'var(--banner-bg-brand)', label: 'Brand', swatch: '#1e40af' },
        { value: 'var(--banner-bg-accent, #7c3aed)', label: 'Accent' },
        { value: 'var(--banner-bg-success, #059669)', label: 'Success' },
        { value: 'var(--banner-bg-danger, #dc2626)', label: 'Danger' },
        { value: '#d97706', label: 'Amber' },
        { value: '#1f2937', label: 'Dark' },
      ],
      { label: 'Background Color' },
    ),
    textColor: field.color(
      [
        { value: 'var(--banner-text-light, #ffffff)', label: 'Light' },
        { value: 'var(--banner-text-muted, #f9fafb)', label: 'Muted' },
        { value: 'var(--banner-text-dark, #1f2937)', label: 'Dark' },
        { value: '#fef3c7', label: 'Warm Light' },
        { value: 'currentColor', label: 'Current color', swatch: '#374151' },
      ],
      { label: 'Text Color' },
    ),
  }),
  defaultValues: () =>
    ({
      backgroundColor: 'var(--banner-bg-brand)',
      textColor: 'var(--banner-text-light, #ffffff)',
    }) as const,
})

export type BannerProps = PropsOf<typeof bannerSchema>
