import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Flag } from 'lucide-react'

export const bannerSchema = defineComponent({
  type: 'banner',
  displayLabel: 'Banner',
  treeIcon: <Flag />,
  defaultValues: () => ({
    text: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Your announcement here' }],
        },
      ],
    },
  }),
  props: field.object({
    text: field.richtext({
      label: 'Text',
      singleBlock: { tag: 'paragraph' },
    }),
    backgroundColor: field
      .color({
        label: 'Background Color',
        presets: [
          {
            value: 'var(--banner-bg-brand)',
            label: 'Brand',
            swatch: '#1e40af',
          },
          { value: 'var(--banner-bg-accent, #7c3aed)', label: 'Accent' },
          { value: 'var(--banner-bg-success, #059669)', label: 'Success' },
          { value: 'var(--banner-bg-danger, #dc2626)', label: 'Danger' },
          { value: '#d97706', label: 'Amber' },
          { value: '#1f2937', label: 'Dark' },
        ],
      })
      .default('var(--banner-bg-brand)'),
    textColor: field
      .color({
        label: 'Text Color',
        presets: [
          { value: 'var(--banner-text-light, #ffffff)', label: 'Light' },
          { value: 'var(--banner-text-muted, #f9fafb)', label: 'Muted' },
          { value: 'var(--banner-text-dark, #1f2937)', label: 'Dark' },
          { value: '#fef3c7', label: 'Warm Light' },
          { value: 'currentColor', label: 'Current color', swatch: '#374151' },
        ],
      })
      .default('var(--banner-text-light, #ffffff)'),
    borderColor: field
      .color({
        label: 'Border Color',
        placeholder: 'Select a color',
        presetsOnly: false,
        presets: [
          {
            value: 'var(--banner-bg-brand)',
            label: 'Brand',
            swatch: '#1e40af',
          },
          { value: 'var(--banner-bg-accent, #7c3aed)', label: 'Accent' },
          { value: '#d97706', label: 'Amber' },
          { value: 'transparent', label: 'None' },
        ],
      })
      .optional(),
  }),
})

export type BannerProps = PropsOf<typeof bannerSchema>
