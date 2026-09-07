import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import { defineDocument, field, symbolRef } from '@rblocks/core/schema'

import { helloWorldSchema } from './schemas/hello-world.schema'

export const pageDocumentType = defineDocument({
  type: 'page',
  displayLabel: 'Page',
  allowedTypes: [helloWorldSchema, symbolRef],
  meta: field.object({
    title: field.string({
      label: 'SEO title',
      placeholder: 'Falls back to the site title.',
    }),
    description: field.string({
      label: 'Meta description',
      placeholder: 'Short summary for search engines and link previews.',
    }),
  }),
})

export const documentTypeRegistry = {
  page: pageDocumentType,
} satisfies DocumentTypeRegistry

export type DocumentTypeRegistryMap = typeof documentTypeRegistry
