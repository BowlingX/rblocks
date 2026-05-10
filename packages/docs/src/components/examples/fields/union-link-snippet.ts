import { field } from '@rblocks/core/schema'

export const link = field.union(
  [
    field.object({
      page: field.string({ label: 'Page ID', placeholder: 'about-us' }),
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
)
