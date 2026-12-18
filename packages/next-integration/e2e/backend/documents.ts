import type { BackendContext } from './operations'

import { documentId, stamp, variantId } from './constants'
import { previewMode } from './content'
import { asArray, backendQuery } from './graphql'

export function documentsHandler(fixture: BackendContext) {
  return backendQuery(
    fixture,
    'ContentDocumentItemsBatch',
    ({ published }) => !published,
    (variables, draft) => ({
      documentItemsBatch: asArray(variables.queries).map((query) => ({
        __typename: 'DocumentItemsBatchEntry',
        items: query.fields?.includes('description')
          ? [
              {
                __typename: 'DocumentItem',
                rowId: documentId,
                type: 'page',
                name: draft ? 'Next draft page' : 'Next live page',
                slugPath: 'preview-next',
                treePath: [documentId],
                status: draft ? 'draft' : 'published',
                data: { description: '' },
                variant: {
                  __typename: 'DocumentItemVariant',
                  rowId: variantId,
                  displayName: previewMode(draft, query.context),
                  startAt: null,
                  endAt: null,
                },
                createdAt: stamp,
                updatedAt: stamp,
                publishedAt: stamp,
                ancestorsList: [],
              },
            ]
          : [],
      })),
    }),
  )
}
