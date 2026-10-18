import type { ContentCollectionItemReadFragment } from '../../../core/src/cms/static/__mocks__/msw'

import { stamp } from './constants'

export function collectionItem(
  number: number,
  published = true,
): ContentCollectionItemReadFragment {
  return {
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
