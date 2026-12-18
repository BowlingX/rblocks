import type { ContentCollectionItemReadFragment } from './operations'

import { stamp } from './constants'

export function collectionItem(
  number: number,
  published = true,
): ContentCollectionItemReadFragment {
  return {
    __typename: 'CollectionItem',
    rowId: `30000000-0000-4000-8000-${String(number).padStart(12, '0')}`,
    revision: 1,
    status: published ? 'published' : 'draft',
    createdAt: stamp,
    updatedAt: stamp,
    publishedAt: published ? stamp : null,
    orderIndex: null,
    orderKey: null,
    treePath: null,
    slugPath: null,
  }
}
