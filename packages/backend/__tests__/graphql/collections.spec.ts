import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  CreateItemMutation,
  itemCreator,
  withSyncedCollections,
} from '../helpers/collection-api.js'
import {
  errorCode,
  fieldErrorsOf,
  runAuthenticatedGraphQLQuery,
  runGraphQLQuery,
  serviceBearerHeaders,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const ItemsQuery = graphql(`
  query CollectionItems($collection: String!, $filter: JSON) {
    collectionItemsList(pCollection: $collection, pFilter: $filter) {
      rowId
      draftData
    }
  }
`)

const notes = defineCollection({
  name: 'graphql-notes',
  titleField: 'title',
  fields: field.object({
    title: field.string(),
    topic: field.string({ index: true }),
  }),
})

test('creates and lists collection items through the API', async () => {
  await withSyncedCollections([notes], async () => {
    const { headers } = await signedInUser('collections')
    for (const [title, topic] of [
      ['First', 'news'],
      ['Second', 'docs'],
    ]) {
      const created = await runAuthenticatedGraphQLQuery(
        CreateItemMutation,
        headers,
        { collection: 'graphql-notes', data: { title, topic } },
      )
      expect(created.errors).toBeUndefined()
    }

    const listed = await runAuthenticatedGraphQLQuery(ItemsQuery, headers, {
      collection: 'graphql-notes',
      filter: { topic: 'docs' },
    })
    expect(listed.errors).toBeUndefined()
    expect(
      listed.data?.collectionItemsList?.map((item) => item?.draftData),
    ).toEqual([{ title: 'Second', topic: 'docs' }])
  })
})

const DeleteItemMutation = graphql(`
  mutation CollectionsSpecDeleteItem($id: UUID!, $revision: Int!) {
    deleteCollectionItem(input: { pId: $id, pRevision: $revision }) {
      result {
        rowId
      }
    }
  }
`)

const EmptyTrashMutation = graphql(`
  mutation CollectionsSpecEmptyTrash($collection: String!) {
    emptyCollectionTrash(input: { pCollection: $collection }) {
      result
    }
  }
`)

test('empties the trash of a collection through the API', async () => {
  await withSyncedCollections([notes], async () => {
    const { headers } = await signedInUser('collections-trash')
    const created = await runAuthenticatedGraphQLQuery(
      CreateItemMutation,
      headers,
      { collection: 'graphql-notes', data: { title: 'Gone', topic: 'news' } },
    )
    const item = created.data?.createCollectionItem?.result
    await runAuthenticatedGraphQLQuery(DeleteItemMutation, headers, {
      id: item?.rowId ?? '',
      revision: item?.revision ?? 0,
    })

    const emptied = await runAuthenticatedGraphQLQuery(
      EmptyTrashMutation,
      headers,
      { collection: 'graphql-notes' },
    )

    expect(emptied.errors).toBeUndefined()
    expect(emptied.data?.emptyCollectionTrash?.result).toBe(1)
  })
})

const ImportItemsMutation = graphql(`
  mutation ImportCollectionItems($collection: String!, $items: JSON!) {
    importCollectionItems(input: { collection: $collection, items: $items }) {
      ids
    }
  }
`)

test('rejects item data that does not fit the synced schema', async () => {
  await withSyncedCollections([notes], async () => {
    const { headers } = await signedInUser('collections-invalid')
    const created = await runAuthenticatedGraphQLQuery(
      CreateItemMutation,
      headers,
      { collection: 'graphql-notes', data: { title: 3, topic: 'news' } },
    )
    expect(errorCode(created.errors)).toBe('INVALID_INPUT')
    expect(fieldErrorsOf(created.errors)).toEqual([
      {
        path: 'title',
        message: 'Invalid input: expected string, received number',
      },
    ])

    const imported = await runAuthenticatedGraphQLQuery(
      ImportItemsMutation,
      headers,
      {
        collection: 'graphql-notes',
        items: [{ title: 'Fine', topic: 'news' }, { title: 'No topic' }],
      },
    )
    expect(fieldErrorsOf(imported.errors)).toEqual([
      {
        path: '1.topic',
        message: 'Invalid input: expected string, received undefined',
      },
    ])

    const listed = await runAuthenticatedGraphQLQuery(ItemsQuery, headers, {
      collection: 'graphql-notes',
    })
    expect(
      listed.data?.collectionItemsList?.map((item) => item?.draftData),
    ).not.toContainEqual({ title: 'Fine', topic: 'news' })
  })
})

test('validates item data for tokens that may write but not read the collection', async () => {
  await withSyncedCollections([notes], async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateItemMutation,
      await serviceBearerHeaders(['content:write']),
      { collection: 'graphql-notes', data: { title: 3, topic: 'news' } },
    )
    expect(errorCode(created.errors)).toBe('INVALID_INPUT')
  })
})

const ReferencedItemsQuery = graphql(`
  query ReferencedCollectionItems($collection: String!) {
    collectionItemsList(pCollection: $collection, pPublished: true) {
      referencedItemsList(
        pExpand: [{ path: ["tag"] }, { path: ["secret"] }]
        pPublished: true
      ) {
        liveData
      }
    }
  }
`)

test('reads the items of reference fields, leaving out those the token may not read', async () => {
  const tags = defineCollection({
    name: 'graphql-tags',
    titleField: 'name',
    publicRead: true,
    fields: field.object({ name: field.string() }),
  })
  const secrets = defineCollection({
    name: 'graphql-secrets',
    titleField: 'name',
    fields: field.object({ name: field.string() }),
  })
  const posts = defineCollection({
    name: 'graphql-posts',
    titleField: 'title',
    publicRead: true,
    fields: field.object({
      title: field.string(),
      tag: reference(tags),
      secret: reference(secrets),
    }),
  })
  await withSyncedCollections([tags, secrets, posts], async () => {
    const { headers } = await signedInUser('collections-references')
    const create = itemCreator(headers)
    const tag = await create('graphql-tags', { name: 'News' })
    const secret = await create('graphql-secrets', { name: 'Hidden' })
    await create('graphql-posts', {
      title: 'Hello',
      tag: itemReference('graphql-tags', tag),
      secret: itemReference('graphql-secrets', secret),
    })

    const read = await runAuthenticatedGraphQLQuery(
      ReferencedItemsQuery,
      await serviceBearerHeaders(),
      { collection: 'graphql-posts' },
    )
    expect(read.errors).toBeUndefined()
    expect(read.data?.collectionItemsList).toEqual([
      { referencedItemsList: [{ liveData: { name: 'News' } }] },
    ])
  })
})

test('rejects referencedItemsList below another one, also through fragments and other fields', async () => {
  const { headers } = await signedInUser('collections-nesting')
  const nested = await runGraphQLQuery({
    query: `
      query Nested {
        collectionItemsList(pCollection: "graphql-posts") {
          referencedItemsList(pExpand: [{ path: ["tag"] }]) { ...Deeper }
        }
      }
      fragment Deeper on CollectionItem {
        references {
          nodes { ... on ItemReference { item { referencedItemsList(pExpand: [{ path: ["tag"] }]) { rowId } } } }
        }
      }
    `,
    headers,
  })
  expect(nested.errors).toEqual([
    expect.objectContaining({
      message:
        'referencedItemsList cannot be selected below another referencedItemsList; nest the paths in pExpand instead.',
    }),
  ])
})

test('rejects ancestorsList below another one and allows it below referencedItemsList', async () => {
  const { headers } = await signedInUser('collections-ancestors')
  const read = (selection: string) =>
    runGraphQLQuery({
      query: `query Read { collectionItemsList(pCollection: "graphql-posts") { ${selection} } }`,
      headers,
    })
  expect(
    (await read('ancestorsList { ancestorsList { rowId } }')).errors,
  ).toEqual([
    expect.objectContaining({
      message:
        'ancestorsList cannot be selected below another ancestorsList; it already lists every item above.',
    }),
  ])
  const below = await read(
    'referencedItemsList(pExpand: [{ path: ["tag"] }]) { ancestorsList { rowId } }',
  )
  expect(JSON.stringify(below.errors ?? [])).not.toContain(
    'cannot be selected below',
  )
})

const BatchQuery = graphql(`
  query CollectionItemsBatch($queries: [CollectionItemsRead!]!) {
    collectionItemsBatch(queries: $queries, published: true) {
      items {
        liveData
        referencedItemsList(pExpand: [{ path: ["tag"] }], pPublished: true) {
          liveData
        }
      }
    }
  }
`)

test('reads several queries of different collections in one request, each in query order', async () => {
  const tags = defineCollection({
    name: 'graphql-batch-tags',
    titleField: 'name',
    publicRead: true,
    fields: field.object({ name: field.string({ index: true }) }),
  })
  const posts = defineCollection({
    name: 'graphql-batch-posts',
    titleField: 'title',
    publicRead: true,
    fields: field.object({ title: field.string(), tag: reference(tags) }),
  })
  await withSyncedCollections([tags, posts], async () => {
    const { headers } = await signedInUser('collections-batch')
    const create = itemCreator(headers)
    const news = await create('graphql-batch-tags', { name: 'News' })
    await create('graphql-batch-tags', { name: 'Travel' })
    await create('graphql-batch-posts', {
      title: 'Hello',
      tag: itemReference('graphql-batch-tags', news),
    })

    const read = await runAuthenticatedGraphQLQuery(
      BatchQuery,
      await serviceBearerHeaders(),
      {
        queries: [
          { collection: 'graphql-batch-tags', sort: 'name', desc: true },
          { collection: 'graphql-batch-posts' },
          { collection: 'graphql-batch-tags', sort: 'name', first: 1 },
        ],
      },
    )
    expect(read.errors).toBeUndefined()
    expect(
      read.data?.collectionItemsBatch.map(({ items }) =>
        items.map((item) => [
          item?.liveData,
          item?.referencedItemsList?.map((referenced) => referenced?.liveData),
        ]),
      ),
    ).toEqual([
      [
        [{ name: 'Travel' }, []],
        [{ name: 'News' }, []],
      ],
      [
        [
          { title: 'Hello', tag: itemReference('graphql-batch-tags', news) },
          [{ name: 'News' }],
        ],
      ],
      [[{ name: 'News' }, []]],
    ])

    const tooMany = await runAuthenticatedGraphQLQuery(
      BatchQuery,
      await serviceBearerHeaders(),
      {
        queries: Array.from({ length: 101 }, () => ({
          collection: 'graphql-batch-tags',
        })),
      },
    )
    expect(errorCode(tooMany.errors)).toBe('CONTENT_REQUEST_INVALID')
  })
})
