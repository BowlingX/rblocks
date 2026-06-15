import { defineDocument, field } from '@rblocks/core/schema'
import { FileText } from 'lucide-react'

export const pageDocumentType = defineDocument({
  type: 'page',
  displayLabel: 'Page',
  treeIcon: <FileText />,
  meta: field.object({
    title: field.string({
      label: 'SEO Title',
      placeholder: 'Defaults to the page name.',
    }),
    description: field.string({
      label: 'Meta Description',
      placeholder: 'Short summary for search engines and link previews.',
    }),
    ogImageUrl: field.string({
      label: 'Open Graph Image URL',
      placeholder: 'https://example.com/og.png',
    }),
    noIndex: field.boolean({
      label: 'Hide from search engines',
    }),
  }),
})
