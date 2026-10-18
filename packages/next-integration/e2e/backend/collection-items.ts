import type {
  ContentCollectionItemsQuery,
  ContentCollectionItemsQueryVariables,
} from '../../../core/src/cms/static/__mocks__/msw'
import type { BackendContext } from './operations'

import { collectionItem } from './collection-item'
import { coverId } from './constants'
import { previewMode, richtext } from './content'
import { backendQuery } from './graphql'

function filterSlug(filter: unknown) {
  if (typeof filter !== 'object' || filter === null || !('slug' in filter))
    return null
  return typeof filter.slug === 'string' ? filter.slug : null
}

function articleData(
  variables: ContentCollectionItemsQueryVariables,
  draft: boolean,
): ContentCollectionItemsQuery {
  const slug = filterSlug(variables.filter)
  const exists =
    variables.collection === 'posts' &&
    (slug === 'post-1' || (draft && slug === 'unpublished-post'))
  if (!exists) return { collectionItemsList: [] }
  const mode = previewMode(draft)
  const data = {
    title: `${mode} article ${slug}`,
    slug,
    date: '2026-01-01',
    featured: false,
    category: null,
    author: null,
    cover: { $asset: true, id: coverId, kind: 'image' },
    content: richtext(`${mode} article body`),
  }
  return {
    collectionItemsList: [
      {
        ...collectionItem(1, slug !== 'unpublished-post'),
        liveData: draft ? null : data,
        draftData: draft ? data : null,
        referencedItemsList: [],
      },
    ],
  }
}

export function collectionItemsHandler(fixture: BackendContext) {
  return backendQuery(
    fixture,
    'ContentCollectionItems',
    ({ published }) => !published,
    articleData,
  )
}
