import type { BackendContext } from './operations'

import { collectionItem } from './collection-item'
import { asArray, backendQuery } from './graphql'

export function collectionBatchHandler(fixture: BackendContext) {
  return backendQuery(
    fixture,
    'ContentCollectionItemsBatch',
    ({ published }) => !published,
    (variables, draft) => ({
      collectionItemsBatch: asArray(variables.queries).map((query) => ({
        __typename: 'CollectionItemsBatchEntry',
        items: Array.from(
          { length: query.after ? 1 : (query.first ?? 0) },
          (_, i) => {
            const number = query.after ? 4 : i + 1
            const data = {
              title: `${draft ? 'Draft' : 'Live'} post ${number}`,
              slug: `post-${number}`,
              date: '2026-01-01',
              category: null,
              author: null,
              cover: null,
            }
            return {
              ...collectionItem(number),
              liveData: data,
              draftData: data,
              referencedItemsList: [],
            }
          },
        ),
      })),
    }),
  )
}
