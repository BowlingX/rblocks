import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  itemCreator,
  withSyncedCollections,
} from '../helpers/collection-api.js'
import {
  errorCode,
  runAuthenticatedGraphQLQuery,
  runGraphQLQuery,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const ReferencedByQuery = graphql(`
  query ReferencedBy($reads: [CollectionReferrersRead!]!) {
    collectionItemsList(pCollection: "graphql-referrer-tags", pSort: "name") {
      draftData
      referencedBy(reads: $reads) {
        referrers {
          item {
            rowId
          }
          data
        }
      }
    }
  }
`)

const tags = defineCollection({
  name: 'graphql-referrer-tags',
  titleField: 'name',
  fields: field.object({ name: field.string({ index: true }) }),
})

const posts = defineCollection({
  name: 'graphql-referrer-posts',
  titleField: 'title',
  fields: field.object({
    title: field.string({ index: true }),
    tag: reference(tags, { index: true }),
  }),
})

const valueOf = (data: unknown, key: string) =>
  (data as Record<string, unknown>)[key]

test('reads the items referencing each listed item, per read', async () => {
  await withSyncedCollections([tags, posts], async () => {
    const { headers } = await signedInUser('referenced-by')
    const create = itemCreator(headers)
    const news = await create('graphql-referrer-tags', { name: 'News' })
    await create('graphql-referrer-tags', { name: 'Travel' })
    for (const title of ['A', 'B', 'C']) {
      await create('graphql-referrer-posts', {
        title,
        tag: itemReference('graphql-referrer-tags', news),
      })
    }

    const read = await runAuthenticatedGraphQLQuery(
      ReferencedByQuery,
      headers,
      {
        reads: [
          {
            collection: 'graphql-referrer-posts',
            field: 'tag',
            sort: 'title',
            fields: ['title'],
          },
          {
            collection: 'graphql-referrer-posts',
            field: 'tag',
            sort: 'title',
            desc: true,
            first: 1,
          },
        ],
      },
    )
    expect(read.errors).toBeUndefined()
    expect(
      read.data?.collectionItemsList?.map((item) => [
        valueOf(item?.draftData, 'name'),
        item?.referencedBy.map(({ referrers }) =>
          referrers.map(({ data }) => data),
        ),
      ]),
    ).toEqual([
      [
        'News',
        [
          [{ title: 'A' }, { title: 'B' }, { title: 'C' }],
          [{ title: 'C', tag: itemReference('graphql-referrer-tags', news) }],
        ],
      ],
      ['Travel', [[], []]],
    ])

    const tooMany = await runAuthenticatedGraphQLQuery(
      ReferencedByQuery,
      headers,
      {
        reads: Array.from({ length: 5 }, () => ({
          collection: 'graphql-referrer-posts',
          field: 'tag',
        })),
      },
    )
    expect(errorCode(tooMany.errors)).toBe('CONTENT_REQUEST_INVALID')
  })
})

const READ = `reads: [{ collection: "graphql-referrer-posts", field: "tag" }]`

test.each([
  [
    `collectionItemsList(pCollection: "graphql-referrer-posts") { referencedItemsList(pExpand: [{ path: ["tag"] }]) { referencedBy(${READ}) { referrers { item { rowId } } } } }`,
    'referencedBy cannot be selected below referencedItemsList; only the items a query lists read their referrers.',
  ],
  [
    `collectionItemsBatch(queries: [{ collection: "graphql-referrer-tags" }]) { items { referencedBy(${READ}) { referrers { item { rowId } } } } }`,
    'referencedBy cannot be selected below collectionItemsBatch; only the items a query lists read their referrers.',
  ],
  [
    `collectionItemsList(pCollection: "graphql-referrer-tags") { referencedBy(${READ}) { referrers { item { ancestorsList { rowId } } } } }`,
    'ancestorsList cannot be selected below referencedBy; items read through referencedBy do not expand.',
  ],
])('rejects nested referrer reads: %s', async (selection, message) => {
  const { headers } = await signedInUser('referenced-by-nesting')
  const read = await runGraphQLQuery({
    query: `query Nested { ${selection} }`,
    headers,
  })
  expect(read.errors).toEqual([expect.objectContaining({ message })])
})
