import { defineDocument, field } from '@rblocks/core/schema'
import { FileText } from 'lucide-react'

import { asset } from '../asset-metadata'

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
    ogImageUrl: asset({
      label: 'Open Graph Image',
    }),
    noIndex: field.boolean({
      label: 'Hide from search engines',
    }),
  }),
})
